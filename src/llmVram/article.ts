// The explanation, checks and FAQ below the calculator, as HTML strings: the page generator writes them into the
// static pages and the app shows the same markup. Numbers come from the calculator's own functions, so the text
// cannot drift from the results. All input is our own text and data files, never something a visitor typed.
import checks from './data/checks.json' with { type: 'json' }
import { GB, KV_TYPES, QUANTS, formulaBytes, kvBytes, need, quant, tableBytes, weightBytes, type KvType } from './calc.ts'
import { DEFAULTS, MACS, MODELS } from './state.ts'
import { fill, gb, runRows } from './view.ts'
import type { VramText } from './text/type.ts'

const M = (id: string) => MODELS.find((m) => m.id === id)!
const signed = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(1)}%`
const ltr = (text: string) => `\u2066${text}\u2069` // the minus sign stays in front in Arabic
const round = (x: number) => { const r = Math.round(x * 10) / 10; return r === 0 ? 0 : r }

// The plain formula against every published file
export const fileChecks = MODELS.flatMap((m) => Object.entries(m.gguf?.files ?? {}).map(([id, bytes]) => {
  const est = formulaBytes(m, quant(id))
  return { name: m.name, quant: id, url: m.gguf!.url, gb: bytes / 1e9, est: est / 1e9, off: round((est / bytes - 1) * 100) }
}))
type LogCheck = { model: string; ctx: number; ubatch: number; window?: number; kv: string; mib: number; url: string; what: string; as_?: string }
export const logChecks = (checks.logs as LogCheck[]).map((c) => {
  const m = M(c.model)
  // server logs with several slots multiply the window by the number of slots
  const groups = c.window ? m.groups.map((g) => (g.kind === 'window' ? { ...g, window: c.window } : g)) : m.groups
  const est = (kvBytes(groups, c.ctx, c.kv as KvType, c.ubatch) + m.stateBytes) / 1024 ** 2
  return { ...c, name: c.as_ ?? m.name, est, off: round((est / c.mib - 1) * 100) }
})

const LLAMA = 'https://github.com/ggml-org/llama.cpp'
/** Every {value} the article and FAQ texts can use. */
function facts(): Record<string, string | number> {
  const total = (q: string) => gb(need(M('llama-3.3-70b'), quant(q), 8192, 'f16').total)
  const kv = (id: string, ctx: number) => gb(kvBytes(M(id).groups, ctx, 'f16') + M(id).stateBytes)
  const top = (gpu: string) => runRows({ ...DEFAULTS, gpu }).filter((r) => r.state === 'room').slice(0, 4).map((r) => r.m.name).join(', ')
  const mac = (size: number) => (MACS.find((m) => m.gb === size)!.share * 100).toFixed(0)
  const q4 = M('qwen4-35b-a3b'), off = [...fileChecks].sort((a, b) => a.off - b.off), low = off[0], high = off[off.length - 1]
  return {
    uLlama: LLAMA, uQuant: `${LLAMA}/blob/master/tools/quantize/README.md`, uCommon: `${LLAMA}/blob/master/common/common.h`,
    uApple: 'https://developer.apple.com/documentation/metal/mtldevice/recommendedmaxworkingsetsize',
    uNvidia: 'https://www.nvidia.com/en-us/geforce/graphics-cards/compare/', uAmd: 'https://www.amd.com/en/products/specifications/graphics.html',
    l2: total('Q2_K'), l4: total('Q4_K_M'), l8: total('Q8_0'), top24: top('rtx-4090'), top16: top('rtx-5080'), top12: top('rtx-3060-12-gb'),
    m24: mac(24), m32: mac(32), m64: mac(64), m128: mac(128), q4w: gb(weightBytes(q4, quant('Q4_K_M'))), q4t: gb(tableBytes(q4, quant('Q4_K_M'))),
    lk8: kv('llama-3.3-70b', 8192), lk128: kv('llama-3.3-70b', 131072), gk8: kv('gemma-4-31b', 8192), gk128: kv('gemma-4-31b', 131072), qk8: kv('qwen4-35b-a3b', 8192), qk128: kv('qwen4-35b-a3b', 131072),
    files: off.length, within: Math.round((off.filter((c) => Math.abs(c.off) <= 5).length / off.length) * 100),
    low: `${low.name} ${low.quant}`, lowOff: ltr(signed(low.off)), high: `${high.name} ${high.quant}`, highOff: ltr(signed(high.off)),
  }
}
let cached: Record<string, string | number> | undefined
const values = () => (cached ??= facts())

const cell = (html: string | number) => `<td dir="ltr">${html}</td>`
const table = (caption: string, head: string[], rows: string[]) =>
  `<div class="vram-scroll"><table><caption>${caption}</caption><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
const row = (name: string, cells: (string | number)[]) => `<tr><th scope="row">${name}</th>${cells.map(cell).join('')}</tr>`

export function articleHtml(T: VramText): string {
  const a = T.article, v = values()
  const p = (text: string, cls = '') => `<p${cls && ` class="${cls}"`}>${fill(text, v)}</p>`
  const bpw = `<div class="vram-scroll"><table><caption>${a.bpw}</caption><thead><tr>${QUANTS.map((q) => `<th scope="col">${q.id}</th>`).join('')}</tr></thead><tbody><tr>${QUANTS.map((q) => cell(q.bpw.toFixed(2))).join('')}</tr></tbody></table></div>`
  const macs = table(a.macCaption, a.macHead, MACS.map((m) => row(`<span dir="ltr">${m.gb} GB</span>`, [`${gb(m.gb * m.share * GB)} GB`, `${+(m.share * 100).toFixed(1)}%`, `<a href="${m.source}">${a.log}</a>${m.old ? ` (${a.oldMac})` : ''}`])))
  const files = table(a.fileCaption, a.fileHead, fileChecks.filter((c) => c.quant === 'Q4_K_M').map((c) => row(c.name, [c.est.toFixed(1), `<a href="${c.url}">${c.gb.toFixed(1)}</a>`, signed(c.off)])))
  const logs = table(a.logCaption, a.logHead, logChecks.map((c) => row(`${c.name}: ${fill(a.logWhat, { ctx: c.ctx.toLocaleString('en-US'), kv: T.ui.kv[c.kv as keyof typeof KV_TYPES] })}${c.window ? `, ${a.slots}` : ''}`, [c.est.toFixed(0), `<a href="${c.url}">${c.mib.toFixed(0)}</a>`, signed(c.off)])))
  const models = table(fill(a.sourcesCaption, { n: MODELS.length }), a.sourcesHead, MODELS.map((m) => row(`${m.name}${m.fixed ? ` (${a.native})` : ''}`, [
    `${gb(weightBytes(m, quant('Q4_K_M')))} GB`, `${gb(need(m, quant('Q4_K_M'), 8192, 'f16').total)} GB`, `${(m.maxCtx / 1024).toFixed(0)}K`, `<a href="${m.source}">config</a>${m.mirror ? ` (${a.mirror})` : ''}`])))
  return `<h2>${a.title}</h2>${p(a.intro)}
<h3>${a.weightsH}</h3>${p(a.weights)}${p(a.weightsFormula, 'vram-formula')}${p(a.weights2)}${bpw}
<h3>${a.kvH}</h3>${p(a.kvFormula, 'vram-formula')}${p(a.kv)}<ul>${[a.kvWindow, a.kvLatent, a.kvLinear].map((x) => `<li>${fill(x, v)}</li>`).join('')}</ul>
<h3>${a.overheadH}</h3>${p(a.overhead)}
<h3>${a.macH}</h3>${p(a.mac)}${macs}
<h3>${a.offH}</h3>${p(a.off)}${p(a.off2)}<details><summary>${a.fileSummary}</summary>${files}</details>${logs}
<h3>${a.notH}</h3>${p(a.not)}
<h3>${a.sourcesH}</h3><details><summary>${a.sourcesSummary}</summary>${models}${p(fill(a.readOn, { date: MODELS.map((m) => m.checked).sort()[0] }))}</details>${p(a.cards)}`
}

/** Plain-text questions and answers, also used for the structured data. */
export const faqItems = (T: VramText) => T.faq.map((x) => ({ q: x.q, a: fill(x.a, values()) }))
