import { useEffect, useRef, useState, type ReactNode } from 'react'
import { toolUse } from '../analytics'
import { articleHtml, faqItems } from './article.ts'
import { GB, QUANTS, fit, need, quant, type Fit, type KvType } from './calc.ts'
import { parseConfig } from './config.ts'
import { CTX, GPUS, MACS, MIN_QUANTS, MODELS, currentModel, macShare, plainGroup, readUrl, toQuery, type State } from './state.ts'
import type { VramText } from './text/type.ts'
import { fill, gb, groupLabel, machine, parserMessage, runRows, shortQuant, tokens, type Row } from './view.ts'
import './vram.css'

type P = { T: VramText }
/** Keeps one term of a formula, or a date, in one piece inside right-to-left text. */
const isolate = (text: string) => `\u2068${text}\u2069`
/** A template with React values; plain values are isolated so names and figures stay left-to-right in Arabic. */
function Rich({ text, v }: { text: string; v: Record<string, ReactNode> }) {
  return <>{text.split(/(\{\w+\})/).map((part, i) => {
    const key = /^\{(\w+)\}$/.exec(part)?.[1]
    return key && key in v ? <bdi key={i}>{v[key]}</bdi> : part
  })}</>
}
/** "… {file}label{/file} …" with the label as a link */
function Linked({ text, href, v = {} }: { text: string; href: string; v?: Record<string, string> }) {
  const [before, label, after] = fill(text, v).split(/\{\/?file\}/)
  return <>{before}<a href={href}>{label}</a>{after}</>
}

const pro = /^(rtx-pro|l40|a100|h100|h200)/
const gpuGroups = (T: VramText): [string, (id: string) => boolean][] => [['GeForce', (id) => /^rtx-\d/.test(id)], ['Radeon', (id) => id.startsWith('rx-')], [T.ui.workstation, (id) => pro.test(id)]]

function Chips({ items, word, label }: { items: { t: string; f: Fit; title?: string }[]; word: Record<Fit, string>; label?: string }) {
  return <ul className="vram-chips" aria-label={label}>{items.map((c) => <li key={c.t} className={c.f} title={c.title}><bdi>{c.t}</bdi><span className="vram-sr"> {word[c.f]}</span></li>)}</ul>
}

export function VramTool({ T }: P) {
  const u = T.ui
  const [s, setS] = useState<State>(() => readUrl(location.search))
  const [rev, setRev] = useState(0) // remounts the free-typed fields when their values change from outside
  const [msg, setMsg] = useState<{ text: string; warn: boolean } | null>(null)
  const [copied, setCopied] = useState('')
  const box = useRef<HTMLElement>(null), result = useRef<HTMLDivElement>(null), hand = useRef<HTMLDivElement>(null), used = useRef(false)

  useEffect(() => {
    const back = () => { setS(readUrl(location.search)); setRev((n) => n + 1) }
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [])

  const record = () => { if (!used.current) { used.current = true; toolUse() } } // one usage event per visit, not one per change
  const go = (next: State, push = false) => {
    setS(next)
    const url = location.pathname + toQuery(next, location.search) + location.hash
    // Safari refuses more than 100 history writes in 10 s (dragging the slider); "Copy link" does not depend on this
    try { history[push ? 'pushState' : 'replaceState'](push ? null : history.state, '', url) } catch { /* the next change writes it */ }
    record()
  }
  const set = (part: Partial<State>) => go({ ...s, ...part })
  const positive = (v: string, max: number, fallback: number) => { const x = Number(v); return x > 0 && Number.isFinite(x) ? Math.min(x, max) : fallback }

  const paste = (value: string) => {
    if (!value.trim()) { setMsg(null); return }
    try {
      const p = parseConfig(JSON.parse(value))
      go({ ...s, model: 'custom', custom: { params: p.estParams ? p.estParams / 1e9 : 0, groups: p.groups, state: p.stateBytes, maxCtx: p.maxCtx } })
      setRev((n) => n + 1)
      setMsg({
        text: [fill(u.paste.read, { name: p.name }), p.estParams ? fill(u.paste.est, { p: (p.estParams / 1e9).toFixed(1) }) : u.paste.noEst, ...p.warnings.map((w) => parserMessage(w, u.paste))].join(' '),
        warn: p.warnings.length > 0 || !p.estParams,
      })
    } catch (e) {
      setMsg({ text: e instanceof SyntaxError ? u.paste.badJson : parserMessage((e as Error).message, u.paste), warn: true })
    }
  }
  const shape = () => {
    const [l, h, d] = [...hand.current!.querySelectorAll('input')].map((x) => Number(x.value))
    if (l > 0 && h > 0 && d > 0) go({ ...s, custom: { ...s.custom, groups: [plainGroup(Math.min(Math.round(l), 4000), h, d)], state: 0 } })
  }
  const copyLink = async () => {
    const url = location.origin + location.pathname + toQuery(s, location.search)
    try { await navigator.clipboard.writeText(url); setCopied(u.copied) } catch { setCopied(u.useBar) }
    setTimeout(() => setCopied(''), 2000)
  }
  const open = (r: Row) => {
    go({ ...s, mode: 'fit', model: r.m.id, quant: r.m.fixed ? s.quant : r.best, table: false }, true)
    box.current?.scrollIntoView({ block: 'start' })
    result.current?.focus({ preventScroll: true })
  }

  const run = s.mode === 'run', custom = s.model === 'custom', model = currentModel(s)
  // One plain group can be edited by hand; anything else came from a config and stays as it is
  const g = s.custom.groups[0], plain = s.custom.groups.length === 1 && g.kind === 'full' ? /^(\d+) layers × (\d+) KV heads × ([\d.]+) × 2$/.exec(g.label) : null
  const ctx = <label>{u.context}<select value={s.ctx} onChange={(e) => set({ ctx: Number(e.target.value) })}>{CTX.map((c) => <option key={c} value={c}>{tokens(c)}</option>)}</select></label>
  const pct = Math.round(macShare(s) * 100)

  return <section className="workbench vram" ref={box}>
    <div className="vram-seg vram-tabs" role="group" aria-label={u.mode}>
      <button type="button" aria-pressed={run} onClick={() => set({ mode: 'run' })}>{u.run}</button>
      <button type="button" aria-pressed={!run} onClick={() => set({ mode: 'fit' })}>{u.fit}</button>
    </div>
    <div className="vram-layout">
      <div className="vram-form">
        {run ? <>
          <div role="group" aria-label={u.hardware}><div className="vram-legend">{u.hardware}</div><div className="vram-seg">
            {([['gpu', u.pc], ['mac', u.mac], ['gb', u.enter]] as const).map(([id, name]) => <button type="button" key={id} aria-pressed={s.hw === id} onClick={() => set({ hw: id })}>{name}</button>)}
          </div></div>
          {s.hw === 'gpu' && <div className="vram-pair vram-card">
            <label>{u.card}<select value={s.gpu} onChange={(e) => set({ gpu: e.target.value })}>{gpuGroups(T).map(([name, test]) => <optgroup key={name} label={name}>{GPUS.filter((x) => test(x.id)).map((x) => <option key={x.id} value={x.id}>{/ GB$/.test(x.name) ? x.name : `${x.name} (${x.gb} GB)`}</option>)}</optgroup>)}</select></label>
            <label>{u.count}<select value={s.count} onChange={(e) => set({ count: Number(e.target.value) })}>{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n}>{n}</option>)}</select></label>
          </div>}
          {s.hw === 'mac' && <>
            <label>{u.unified}<select value={s.mac} onChange={(e) => set({ mac: Number(e.target.value), share: null })}>{MACS.map((m) => <option key={m.gb} value={m.gb}>{m.gb} GB</option>)}</select></label>
            <label><span>{u.share} <output dir="ltr">{pct}% = {gb(s.mac * macShare(s) * GB)} GB</output></span><input type="range" min="50" max="95" step="1" value={pct} onChange={(e) => { const x = Number(e.target.value) / 100; set({ share: Math.abs(x - MACS.find((m) => m.gb === s.mac)!.share) < 0.006 ? null : x }) }} /></label>
          </>}
          {s.hw === 'gb' && <label>{u.gbField}<input key={rev} type="number" min="1" max="4096" step="any" inputMode="decimal" defaultValue={s.gb} onChange={(e) => set({ gb: positive(e.target.value, 4096, s.gb) })} /></label>}
          <div className="vram-pair">{ctx}<label>{u.lowest}<select value={s.min} onChange={(e) => set({ min: e.target.value })}>{MIN_QUANTS.map((q) => <option key={q}>{q}</option>)}</select></label></div>
        </> : <>
          <label>{u.model}<select value={s.model} onChange={(e) => { setMsg(null); set({ model: e.target.value, table: false }) }}>{MODELS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}<option value="custom">{u.other}</option></select></label>
          {custom && <>
            <label><span>{u.paste.label} <small>{u.paste.optional}</small></span><textarea rows={3} dir="ltr" spellCheck={false} placeholder={'{ "num_hidden_layers": 32, … }'} onChange={(e) => paste(e.target.value)} /></label>
            <p className={`vram-hint${msg?.warn ? ' vram-warn' : ''}`} role="status">{msg?.text}</p>
            <label>{u.params}<input key={`p${rev}`} type="number" min="0.01" step="any" inputMode="decimal" defaultValue={s.custom.params ? +s.custom.params.toPrecision(5) : ''} onChange={(e) => go({ ...s, custom: { ...s.custom, params: positive(e.target.value, 20000, 0) } })} /></label>
            <div className="vram-pair vram-three" ref={hand} key={`h${rev}`}>{[u.layers, u.heads, u.headSize].map((name, i) => <label key={name}>{name}<input type="number" min="1" step="any" inputMode="numeric" placeholder={u.auto} defaultValue={plain ? plain[i + 1] : ''} onChange={shape} /></label>)}</div>
            <label>{u.maxCtx}<input key={`m${rev}`} type="number" min="512" step="1" inputMode="numeric" defaultValue={s.custom.maxCtx} onChange={(e) => go({ ...s, custom: { ...s.custom, maxCtx: positive(e.target.value, 1e8, s.custom.maxCtx) } })} /></label>
          </>}
          {model.tableParams && <label className="vram-check"><input type="checkbox" checked={s.table} onChange={(e) => set({ table: e.target.checked })} />{u.tableOnGpu}</label>}
          <div className="vram-pair">{ctx}{!model.fixed && <label>{u.quant}<select value={s.quant} onChange={(e) => set({ quant: e.target.value })}>{QUANTS.map((q) => <option key={q.id}>{q.id}</option>)}</select></label>}</div>
        </>}
        <label>{u.cache}<select value={s.kv} onChange={(e) => set({ kv: e.target.value as KvType })}>{(['f16', 'q8_0', 'q4_0'] as const).map((k) => <option key={k} value={k}>{u.kv[k]}{k === 'f16' ? ` (${u.defaultMark})` : ''}</option>)}</select></label>
        <button type="button" className="vram-copy" onClick={copyLink} aria-live="polite">{copied || u.copyLink}</button>
      </div>
      <div className="vram-result" data-output ref={result} tabIndex={-1}>{run ? <RunResult T={T} s={s} open={open} /> : <FitResult T={T} s={s} />}</div>
    </div>
  </section>
}

function RunResult({ T, s, open }: P & { s: State; open: (r: Row) => void }) {
  const u = T.ui, { cap, devices } = machine(s), rows = runRows(s)
  const of = (f: Fit) => rows.filter((r) => r.state === f)
  const room = of('room'), tight = of('tight'), no = of('no').reverse()
  const hw = s.hw === 'mac' ? fill(u.macName, { n: s.mac }) : s.hw === 'gb' ? fill(u.gpuMem, { n: s.gb }) : `${s.count > 1 ? `${s.count} × ` : ''}${GPUS.find((x) => x.id === s.gpu)!.name}`
  const list = (items: Row[]) => <ul className="vram-rows">{items.map((r) => {
    const moe = /^(.+) total, (.+) active$/.exec(r.m.moe ?? '')
    const kind = moe ? fill(u.moe, { total: moe[1], active: moe[2] }) : `${(r.m.params / 1e9).toFixed(r.m.params < 1e10 ? 1 : 0)}B`
    const extra = [r.m.tableParams ? fill(u.tableIn, { gb: gb(need(r.m, quant(r.best), s.ctx, s.kv).table) }) : '', r.ctx < s.ctx ? fill(u.ctxLimited, { ctx: tokens(r.ctx) }) : ''].filter(Boolean)
    const href = toQuery({ ...s, mode: 'fit', model: r.m.id, quant: r.m.fixed ? s.quant : r.best })
    return <li key={r.m.id} className={r.state}>
      <div className="vram-who"><a href={href || './'} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); open(r) }}><bdi>{r.m.name}</bdi></a><span>{kind}</span>{extra.map((x) => <span key={x}>{x}</span>)}</div>
      <div className="vram-amount"><b dir="ltr">{gb(r.total)} GB</b><span>{r.m.fixed ? u.native : fill(u.at, { q: r.best })}</span></div>
      <div className="vram-meter" aria-hidden="true"><i style={{ width: `${Math.min(100, (r.total / cap) * 100).toFixed(1)}%` }} /></div>
      <Chips label={u.levels} word={u.word} items={r.chips.map((c) => ({ t: r.m.fixed ? u.native : shortQuant(c.id), f: c.f, title: `${r.m.fixed ? u.native : c.id}: ${gb(c.total)} GB, ${u.word[c.f]}` }))} />
    </li>
  })}</ul>
  return <>
    <p className="vram-answer" aria-live="polite"><Rich text={u.answer} v={{ hw: <strong>{hw}</strong>, n: <strong>{room.length + tight.length}</strong>, total: rows.length, q: s.min, ctx: tokens(s.ctx) }} />{s.hw === 'mac' ? ` ${fill(u.macUsable, { gb: gb(cap) })}` : devices > 1 ? ` ${fill(u.together, { gb: gb(cap) })}` : ''}</p>
    <Key T={T} room={devices > 1 ? u.keyRoomCard : u.keyRoom} />
    <h3>{u.hRoom} <small>{room.length}</small></h3>{room.length ? list(room) : <p className="vram-hint">{u.noneRoom}</p>}
    <h3>{u.hTight} <small>{tight.length}</small></h3>{tight.length ? <><p className="vram-hint">{u.tightHint}</p>{list(tight)}</> : <p className="vram-hint">{u.none}</p>}
    <details key={String(!room.length && !tight.length)} open={!room.length && !tight.length}><summary>{fill(u.hNo, { q: s.min })} <small>{no.length}</small></summary>{list(no)}</details>
  </>
}

const Key = ({ T, room }: P & { room: string }) => <ul className="vram-key vram-chips">{([['room', room], ['tight', T.ui.word.tight], ['no', T.ui.word.no]] as const).map(([f, name]) => <li key={f}><i className={f} aria-hidden="true">Q8</i> {name}</li>)}</ul>

function FitResult({ T, s }: P & { s: State }) {
  const u = T.ui, m = currentModel(s), q = quant(s.quant), n = need(m, q, s.ctx, s.kv, 1, s.table)
  const name = s.model === 'custom' ? u.yourModel : m.name
  if (!m.params) return <><p className="vram-answer"><strong>{u.askParams}</strong></p><p className="vram-hint">{fill(u.askParamsHint, { gb: gb(n.kv), ctx: tokens(n.ctx) })}</p></>
  const how = m.fixed ? <Linked text={u.howFixed} href={m.fixed.url} />
    : m.gguf?.files[q.id] ? <Linked text={u.howFile} href={m.gguf.url} v={{ q: q.id }} />
      : fill(u.howFormula, { p: (m.params / 1e9).toFixed(1), b: q.bpw.toFixed(2) })
  const kv = [...m.groups.map((g) => groupLabel(g.label, u.groups).split(' × ').map(isolate).join(' × ')), fill(u.perToken, { ctx: tokens(n.ctx), kv: u.kv[s.kv] }), ...(m.stateBytes ? [fill(u.state, { mb: (m.stateBytes / 1024 ** 2).toFixed(0) })] : [])]
  const parts: [string, string, number, ReactNode][] = [['w', u.weights, n.weights, how], ['k', u.kvCache, n.kv, kv.map((x) => <span key={x}>{x}</span>)], ['o', u.overhead, n.overhead, u.howOverhead]]
  const cards = [8, 12, 16, 24, 32, 48, 96].map((c) => ({ t: fill(u.cardN, { n: c }), f: fit(n.total, c * GB) }))
  const macs = MACS.filter((x) => [16, 24, 32, 48, 64, 128, 256, 512].includes(x.gb)).map((x) => ({ t: fill(u.macName, { n: x.gb }), f: fit(n.total, x.gb * x.share * GB) }))
  return <>
    <p className="vram-answer"><Rich text={u.needs} v={{ model: <strong>{name}</strong>, q: m.fixed ? u.native : q.id, ctx: tokens(n.ctx) }} /></p>
    <p className="vram-big" dir="ltr" aria-live="polite">{gb(n.total)} GB</p>
    <div className="vram-stack" aria-hidden="true">{parts.map(([c, , v]) => <i key={c} className={c} style={{ width: `${((v / n.total) * 100).toFixed(2)}%` }} />)}</div>
    <table className="vram-parts"><tbody>{parts.map(([c, label, v, why]) => <tr key={c}><th scope="row"><i className={c} aria-hidden="true" />{label}</th><td><bdi dir="ltr">{gb(v)} GB</bdi></td><td>{why}</td></tr>)}</tbody></table>
    {n.ctx < s.ctx && <p className="vram-hint">{fill(u.noteCtx, { model: name, ctx: tokens(m.maxCtx) })}</p>}
    {m.tableParams && <p className="vram-hint">{fill(s.table ? u.tableCounted : u.tableNot, { gb: gb(n.table) })}</p>}
    <h3>{u.where}</h3><Chips items={cards} word={u.word} /><Chips items={macs} word={u.word} />
    <Key T={T} room={u.keyRoom} />
    {!m.fixed && <div className="vram-scroll"><table className="vram-levels"><caption>{fill(u.caption, { model: name, ctx: tokens(n.ctx) })}</caption><thead><tr><th scope="col">{u.level}</th><th scope="col">{u.weights}</th><th scope="col">{u.total}</th></tr></thead>
      <tbody>{QUANTS.map((x) => { const y = need(m, x, s.ctx, s.kv, 1, s.table); return <tr key={x.id} className={x.id === q.id ? 'on' : undefined}><th scope="row">{x.id}</th><td dir="ltr">{gb(y.weights)} GB</td><td dir="ltr">{gb(y.total)} GB</td></tr> })}</tbody></table></div>}
    {m.source && <p className="vram-hint"><Linked text={u.source} href={m.source} v={{ date: isolate(m.checked) }} />{m.mirror && ` ${u.mirror}`}</p>}
  </>
}

/** Our own text and data (article.ts), the same markup the static page already has. */
export const VramArticle = ({ T }: P) => <section className="vram-article" dangerouslySetInnerHTML={{ __html: articleHtml(T) }} />
export const VramFaq = ({ T }: P) => <>{faqItems(T).map((x) => <div key={x.q}><h3>{x.q}</h3><p>{x.a}</p></div>)}</>
