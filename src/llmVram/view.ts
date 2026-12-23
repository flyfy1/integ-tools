// From state to rows and figures. No JSX here: the page generator and the tests import it in Node.
import { GB, fit, need, quant, type Fit, type Model } from './calc.ts'
import { GPUS, MODELS, macShare, type State } from './state.ts'
import type { VramText } from './text/type.ts'

export const gb = (b: number) => { const v = b / GB; return v >= 100 ? v.toFixed(0) : v.toFixed(1) }
export const tokens = (n: number) => (n >= 1048576 ? `${+(n / 1048576).toFixed(1)}M` : n >= 1024 ? `${Math.round(n / 1024)}K` : String(n))
export const shortQuant = (id: string) => id.replace(/_K(_M)?$|_0$/, '').replace('IQ4_XS', 'IQ4')
export const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (all, k: string) => (k in v ? String(v[k]) : all))

export function machine(s: State): { cap: number; devices: number } {
  if (s.hw === 'mac') return { cap: s.mac * macShare(s) * GB, devices: 1 }
  if (s.hw === 'gb') return { cap: s.gb * GB, devices: 1 }
  return { cap: GPUS.find((x) => x.id === s.gpu)!.gb * s.count * GB, devices: s.count }
}

const RUN_QUANTS = ['Q8_0', 'Q6_K', 'Q5_K_M', 'Q4_K_M', 'Q3_K_M']
export type Row = { m: Model; state: Fit; best: string; total: number; chips: { id: string; f: Fit; total: number }[]; ctx: number }

export function runRows(s: State): Row[] {
  const { cap, devices } = machine(s)
  return [...MODELS].sort((a, b) => b.params - a.params).map((m) => {
    const ids = m.fixed ? [m.fixed.label] : RUN_QUANTS
    const chips = ids.map((id) => { const n = need(m, quant(id), s.ctx, s.kv, devices); return { id, total: n.total, f: fit(n.total, cap, devices) } })
    // Best level at or above the reader's minimum: prefer one with room, then one that just fits
    const ok = m.fixed ? chips : chips.slice(0, RUN_QUANTS.indexOf(s.min) + 1)
    const best = ok.find((c) => c.f === 'room') ?? ok.find((c) => c.f === 'tight') ?? ok[ok.length - 1]
    return { m, chips, state: best.f, best: best.id, total: best.total, ctx: Math.min(s.ctx, m.maxCtx) }
  })
}

/** Cache-group labels are written in English by config.ts ("16 full layers × 4 KV heads × 256 × 2"). */
export function groupLabel(label: string, w: VramText['ui']['groups']): string {
  return label
    .replace(/window layers \(([\d,]+) tokens\)/, (_, n: string) => fill(w.window, { n }))
    .replace('full layers', w.full).replace('indexer caches', w.indexer).replace('latent values', w.latent)
    .replace('KV heads', w.heads).replace(/\bpasses\b/, w.passes).replace(/\blayers\b/, w.layers).replace(/\bvalues\b/, w.values)
}

/** The parser's English messages in the page language; an unknown message is shown as it is. */
export function parserMessage(message: string, p: VramText['ui']['paste']): string {
  const names = /not recognised here \((.*)\) and may/.exec(message)
  if (names) return fill(p.unknown, { names: names[1] })
  if (/not modelled here/.test(message)) return p.unmodelled
  if (/names a sliding window/.test(message)) return p.windowUnclear
  if (/config\.json|num_hidden_layers|head_dim/.test(message)) return p.badConfig
  return message
}
