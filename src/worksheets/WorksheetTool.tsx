import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { toolUse } from '../analytics'
import { articleHtml, faqItems } from './article.ts'
import { MM, guides, layout, names, type Settings, type Sheet } from './layout.ts'
import { cursiveLetters, printLetters, type Letters } from './letters.ts'
import { pathOf, pdf } from './pdf.ts'
import type { SheetKind, WorksheetText } from './text/type.ts'
import './worksheets.css'

type P = { T: WorksheetText; kind: SheetKind; locale: string }
const fill = (text: string, v: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (all, k) => String(v[k] ?? all))

// Letter data, fetched once per visit
const get = async (file: string) => { const r = await fetch(`/worksheet-fonts/${file}`); if (!r.ok) throw new Error(file); return r }
let printing: Promise<Letters> | undefined, joined: Promise<Letters> | undefined
const loadPrint = () => (printing ??= get('print.json').then(async (r) => printLetters(await r.json())).catch((e) => { printing = undefined; throw e }))
const loadCursive = () => (joined ??= Promise.all([import('harfbuzzjs'), get('cursive.json').then((r) => r.json()), get('cursive.ttf').then((r) => r.arrayBuffer())])
  .then(([hb, data, font]) => cursiveLetters(data, hb, font)).catch((e) => { joined = undefined; throw e }))

const SAMPLE = {
  names: 'Olivia\nMateo\nZoë',
  cursive: 'The quick brown fox jumps over the lazy dog.',
  words: 'because\nfriend\nbeautiful\nwonderful',
  alphabet: 'Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm Nn Oo Pp Qq Rr Ss Tt Uu Vv Ww Xx Yy Zz',
}
const SIZES = [[25.4, '1'], [19.05, '¾'], [15.875, '⅝'], [12.7, '½'], [9.525, '⅜']] as const
const DEFAULTS: Record<SheetKind, Settings> = {
  names: { paper: 'letter', landscape: false, style: 'dashed', guides: 'full', size: 19.05, repeat: 0, trace: 0, blank: 2, example: true, each: true, heading: false },
  cursive: { paper: 'letter', landscape: false, style: 'gray', guides: 'full', size: 12.7, repeat: 0, trace: 1, blank: 1, example: true, each: false, heading: true },
}
/** A4 everywhere except where Letter is the usual paper; read from the browser's region, nothing is stored. */
const usualPaper = (): Settings['paper'] => (/-(US|CA|MX|PH|CL|CO|VE|GT|CR|PA|DO|SV|PR)\b/i.test(navigator.language) || navigator.language === 'en' ? 'letter' : 'a4')

function Page({ sheet, index, set, label }: { sheet: Sheet; index: number; set: Settings; label?: string }) {
  const page = sheet.pages[index], rgb = (c: number[]) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`
  return <svg viewBox={`0 0 ${sheet.width} ${sheet.height}`} direction="ltr" role={label ? 'img' : undefined} aria-label={label} fill="none" strokeLinecap="round" strokeLinejoin="round">
    {guides(sheet, page, set.guides).map((l, i) => <path key={i} d={`M${l.x0} ${l.y}H${l.x1}`} stroke={rgb(l.color)} strokeWidth={l.width} strokeDasharray={l.dash?.join(' ')} strokeLinecap="butt" />)}
    {page.marks.map((m, i) => { const s = sheet.shapes[m.shape]; return <path key={i} transform={`translate(${m.x.toFixed(2)} ${m.y.toFixed(2)})`} d={pathOf(s.lines, 'M', 'L', 0)} stroke={rgb([s.gray, s.gray, s.gray])} strokeWidth={s.width} /> })}
  </svg>
}

export function WorksheetTool({ T, kind }: P) {
  const u = T.ui, part = T[kind]
  const [text, setText] = useState(SAMPLE[kind])
  const [set, setSet] = useState<Settings>(() => ({ ...DEFAULTS[kind], paper: usualPaper() }))
  const [letters, setLetters] = useState<{ main: Letters; print: Letters } | null>(null)
  const [failed, setFailed] = useState(false)
  const [at, setAt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [paper, setPaper] = useState(false) // all pages are in the document while the browser prints
  const used = useRef(false)

  const load = () => {
    Promise.all([kind === 'names' ? loadPrint() : loadCursive(), loadPrint()]).then(([main, print]) => setLetters({ main, print }), () => setFailed(true))
  }
  useEffect(load, [])
  // While this page is open, printing (the button or the browser's own command) gives the sheets and not the website.
  useEffect(() => {
    const before = () => flushSync(() => setPaper(true)), after = () => setPaper(false)
    addEventListener('beforeprint', before); addEventListener('afterprint', after)
    return () => { removeEventListener('beforeprint', before); removeEventListener('afterprint', after) }
  }, [])
  const ready = Boolean(letters)
  useEffect(() => {
    if (!ready) return
    document.documentElement.classList.add('ws-on')
    return () => document.documentElement.classList.remove('ws-on')
  }, [ready])

  const typed = useDeferredValue(text)
  const sheet = useMemo(() => letters && layout(kind === 'names' ? names(typed) : typed.split(/\r?\n/), letters.main, set, { letters: letters.print, name: 'Name', date: 'Date' }), [letters, typed, set, kind])
  const pages = sheet?.pages.length ?? 1, index = Math.min(at, pages - 1)

  const record = () => { if (!used.current) { used.current = true; toolUse() } }
  const change = (next: Partial<Settings>) => { record(); setSet((s) => ({ ...s, ...next })) }
  const write = (value: string) => { record(); setText(value) }
  const save = async () => {
    if (!sheet || busy) return
    record(); setBusy(true)
    try {
      const name = kind === 'names' ? 'name-tracing' : 'cursive-worksheet'
      const url = URL.createObjectURL(new Blob([(await pdf(sheet, set.guides, kind === 'names' ? 'Name tracing' : 'Cursive practice')) as BlobPart], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url; a.download = `${name}.pdf`; a.click()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } finally { setBusy(false) }
  }
  const print = () => { record(); flushSync(() => setPaper(true)); window.print() }

  const pick = <K extends keyof Settings>(label: string, key: K, options: [Settings[K], string][]) => <label key={key}>{label}
    <select value={options.findIndex(([v]) => v === set[key])} onChange={(e) => change({ [key]: options[Number(e.target.value)][0] } as Partial<Settings>)}>{options.map(([v, name], i) => <option key={String(v)} value={i}>{name}</option>)}</select></label>
  const check = (label: string, key: 'example' | 'heading' | 'each', extra: Partial<Settings> = {}) => <label className="ws-check"><input type="checkbox" checked={set[key]} onChange={(e) => change({ [key]: e.target.checked, ...(e.target.checked ? extra : {}) })} />{label}</label>
  const count = (from: number, to: number): [number, string][] => Array.from({ length: to - from + 1 }, (_, i) => [from + i, String(from + i)])

  return <section className="workbench ws">
    <div className="ws-write">
      <label htmlFor="ws-text">{part.input}</label>
      <textarea id="ws-text" dir="auto" rows={kind === 'names' ? 5 : 4} value={text} onChange={(e) => write(e.target.value)} spellCheck={false} autoComplete="off" aria-describedby="ws-hint" />
      <p className="ws-hint" id="ws-hint">{part.hint}</p>
      {kind === 'cursive' && <div className="ws-samples" role="group" aria-label={T.cursive.samples}><span>{T.cursive.samples}</span>
        {([[T.cursive.sentence, SAMPLE.cursive], [T.cursive.words, SAMPLE.words], [T.cursive.alphabet, SAMPLE.alphabet]] as const).map(([name, value]) => <button type="button" key={name} onClick={() => write(value)}>{name}</button>)}</div>}
      <div className="ws-warn" role="status">
        {sheet && sheet.missing.length > 0 && <p><b>{fill(u.missing, { chars: sheet.missing.slice(0, 20).join(' ') })}</b> {u.latin}</p>}
        {sheet && sheet.skipped.length > 0 && <p>{fill(u.skipped, { names: sheet.skipped.slice(0, 5).join(', ') + (sheet.skipped.length > 5 ? '…' : '') })}</p>}
      </div>
      <div className="ws-actions">
        <button type="button" className="primary" onClick={save} disabled={!sheet || busy}>{busy ? u.pdfWorking : u.pdf}{pages > 1 && !busy && <small> {fill(u.pages, { n: pages })}</small>}</button>
        <button type="button" onClick={print} disabled={!sheet}>{u.print}</button>
      </div>
    </div>
    <div className="ws-view">
      <div className={`ws-paper${set.landscape ? ' wide' : ''}`} data-output>
        {sheet ? <Page sheet={sheet} index={index} set={set} label={fill(u.preview, { i: index + 1, n: pages })} /> : <p className="ws-wait">{failed ? <>{u.failed} <button type="button" onClick={() => { setFailed(false); load() }}>{u.retry}</button></> : u.loading}</p>}
      </div>
      {pages > 1 && <div className="ws-pager"><button type="button" onClick={() => setAt(index - 1)} disabled={!index} aria-label={u.prev}><i aria-hidden="true">‹</i></button><span aria-live="polite">{fill(u.page, { i: index + 1, n: pages })}</span><button type="button" onClick={() => setAt(index + 1)} disabled={index === pages - 1} aria-label={u.next}><i aria-hidden="true">›</i></button></div>}
    </div>
    <div className="ws-set">
      <p className="ws-hint">{u.privacy}</p>
      {pick(u.style, 'style', [['dashed', u.dashed], ['gray', u.gray], ['empty', u.empty]])}
      {pick(u.size, 'size', SIZES.map(([mm, inch]) => [mm, `\u2066${Math.round(mm)} mm (${inch} in)\u2069`]))}
      {pick(u.trace, 'trace', [...(set.each ? [[0, u.fill] as [number, string]] : []), ...count(1, 6)])}
      {pick(u.blank, 'blank', count(0, 4))}
      {pick(u.paper, 'paper', [['letter', u.letter], ['a4', u.a4]])}
      {pick(u.direction, 'landscape', [[false, u.portrait], [true, u.landscape]])}
      <details><summary>{u.more}</summary><div>
        {pick(u.repeat, 'repeat', [[0, u.asMany], ...count(1, 6)])}
        {pick(u.lines, 'guides', [['full', u.full], ['base', u.base], ['none', u.none]])}
        {check(u.example, 'example')}
        {check(u.heading, 'heading')}
        {kind === 'cursive' && <label className="ws-check"><input type="checkbox" checked={set.each} onChange={(e) => change({ each: e.target.checked, trace: e.target.checked ? 0 : Math.max(1, set.trace) })} />{u.each}</label>}
      </div></details>
    </div>
    {sheet && createPortal(<div className="ws-print" dir="ltr" aria-hidden="true">
      <style>{`@page{size:${set.paper === 'a4' ? 'A4' : 'letter'} ${set.landscape ? 'landscape' : 'portrait'};margin:0}`}</style>
      {paper && sheet.pages.map((_, i) => <div key={i} style={{ width: `${sheet.width / MM}mm`, height: `${sheet.height / MM - 0.2}mm` }}><Page sheet={sheet} index={i} set={set} /></div>)}
    </div>, document.body)}
  </section>
}

/** Our own text (article.ts), the same markup the static page already has. */
export const WorksheetArticle = ({ T, kind, locale }: P) => <section className="ws-article" dangerouslySetInnerHTML={{ __html: articleHtml(T, kind, locale) }} />
export const WorksheetFaq = ({ T, kind }: P) => <>{faqItems(T, kind).map((x) => <div key={x.q}><h3>{x.q}</h3><p>{x.a}</p></div>)}</>
