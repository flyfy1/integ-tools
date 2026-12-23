// Page state and its URL form. Defaults are left out of the URL, so the plain address shows the default result.
import modelData from './data/models.json' with { type: 'json' }
import hw from './data/hardware.json' with { type: 'json' }
import { KV_TYPES, QUANTS, type KvGroup, type KvType, type Model } from './calc.ts'

export const MODELS = modelData as Model[]
export const GPUS = hw.gpus
export const MACS = hw.macs as { gb: number; share: number; source: string; old?: boolean }[]
export const CTX = [2048, 4096, 8192, 16384, 32768, 65536, 131072, 262144, 524288, 1048576]
export const MIN_QUANTS = ['Q8_0', 'Q6_K', 'Q5_K_M', 'Q4_K_M', 'Q3_K_M']

export type Custom = { params: number; groups: KvGroup[]; state: number; maxCtx: number }
export type State = {
  mode: 'run' | 'fit'
  hw: 'gpu' | 'mac' | 'gb'
  gpu: string
  count: number
  mac: number
  share: number | null // null: the default for that Mac size
  gb: number
  ctx: number
  kv: KvType
  min: string
  model: string // 'custom' uses `custom`
  quant: string
  table: boolean
  custom: Custom
}

export const plainGroup = (layers: number, heads: number, dim: number): KvGroup => ({
  kind: 'full', layers, elems: heads * dim * 2, label: `${layers} layers × ${heads} KV heads × ${dim} × 2`,
})

export const DEFAULTS: State = {
  mode: 'run', hw: 'gpu', gpu: 'rtx-4090', count: 1, mac: 24, share: null, gb: 24, ctx: 8192, kv: 'f16', min: 'Q4_K_M',
  model: 'qwen4-35b-a3b', quant: 'Q4_K_M', table: false,
  custom: { params: 8, groups: [plainGroup(32, 8, 128)], state: 0, maxCtx: 131072 },
}

const clamp = (v: string | null, lo: number, hi: number, d: number) => {
  const x = v === null || v.trim() === '' ? NaN : Number(v)
  return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d
}
const pick = <T extends string>(v: string | null, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d)

/** Cache groups in the URL: `full.10.4096_window.50.8192.1024` (kind, layers, values per token, window). */
export const packGroups = (gs: KvGroup[]) => gs.map((g) => [g.kind, g.layers, g.elems, ...(g.window ? [g.window] : [])].join('.')).join('_')
export function unpackGroups(s: string | null): KvGroup[] | null {
  if (!s) return null
  const out: KvGroup[] = []
  for (const part of s.split('_').slice(0, 6)) {
    const [kind, l, e, w] = part.split('.')
    const layers = Number(l), elems = Number(e), window = Number(w)
    if ((kind !== 'full' && kind !== 'window') || !(layers > 0 && layers <= 4000) || !(elems > 0 && elems <= 1e7)) return null
    if (kind === 'window' && !(window > 0 && window <= 1e8)) return null
    out.push({ kind, layers, elems, ...(kind === 'window' ? { window } : {}), label: `${layers} ${kind === 'window' ? `window layers (${window.toLocaleString('en-US')} tokens)` : 'layers'} × ${elems.toLocaleString('en-US')} values` })
  }
  return out
}

export function readUrl(search: string): State {
  const p = new URLSearchParams(search)
  const d = DEFAULTS
  const mac = Number(p.get('mac'))
  const s: State = {
    mode: pick(p.get('mode'), ['run', 'fit'], d.mode),
    hw: pick(p.get('hw'), ['gpu', 'mac', 'gb'], d.hw),
    gpu: pick(p.get('gpu'), GPUS.map((g) => g.id), d.gpu),
    count: Math.round(clamp(p.get('n'), 1, 8, d.count)),
    mac: MACS.some((m) => m.gb === mac) ? mac : d.mac,
    share: p.has('share') ? clamp(p.get('share'), 50, 95, 75) / 100 : null,
    gb: clamp(p.get('gb'), 1, 4096, d.gb),
    ctx: CTX.includes(Number(p.get('ctx'))) ? Number(p.get('ctx')) : d.ctx,
    kv: pick(p.get('kv'), Object.keys(KV_TYPES) as KvType[], d.kv),
    min: pick(p.get('min'), MIN_QUANTS, d.min),
    model: pick(p.get('model'), [...MODELS.map((m) => m.id), 'custom'], d.model),
    quant: pick(p.get('quant'), QUANTS.map((q) => q.id), d.quant),
    table: p.get('table') === 'gpu',
    custom: { ...d.custom },
  }
  const groups = unpackGroups(p.get('layers'))
  if (s.model === 'custom')
    s.custom = {
      params: clamp(p.get('params'), 0, 20000, d.custom.params), groups: groups ?? d.custom.groups,
      state: clamp(p.get('state'), 0, 1e11, 0), maxCtx: clamp(p.get('max'), 512, 1e8, d.custom.maxCtx),
    }
  return s
}

/** Query string for a state; utm_* tags already in the address are kept. */
export function toQuery(s: State, current = ''): string {
  const p = new URLSearchParams()
  const d = DEFAULTS
  const set = (k: string, v: string | number, dv?: string | number) => { if (v !== dv) p.set(k, String(v)) }
  set('mode', s.mode, d.mode)
  // Kept in both views, so switching back finds the same hardware
  set('hw', s.hw, d.hw)
  if (s.hw === 'gpu') { set('gpu', s.gpu, d.gpu); set('n', s.count, d.count) }
  if (s.hw === 'mac') { set('mac', s.mac, d.mac); if (s.share !== null) set('share', Math.round(s.share * 100)) }
  if (s.hw === 'gb') set('gb', s.gb, d.gb)
  set('min', s.min, d.min)
  if (s.mode === 'fit') {
    set('model', s.model, d.model)
    set('quant', s.quant, d.quant)
    if (s.table) p.set('table', 'gpu')
    if (s.model === 'custom') {
      set('params', s.custom.params); set('layers', packGroups(s.custom.groups)); set('max', s.custom.maxCtx, d.custom.maxCtx)
      set('state', s.custom.state, 0)
    }
  }
  set('ctx', s.ctx, d.ctx)
  set('kv', s.kv, d.kv)
  for (const [k, v] of new URLSearchParams(current)) if (k.startsWith('utm_')) p.set(k, v)
  const q = p.toString()
  return q ? `?${q}` : ''
}

export const macShare = (s: State) => s.share ?? MACS.find((m) => m.gb === s.mac)!.share

export function currentModel(s: State): Model {
  if (s.model !== 'custom') return MODELS.find((m) => m.id === s.model)!
  const c = s.custom
  return { id: 'custom', name: 'Your model', params: c.params * 1e9, groups: c.groups, stateBytes: c.state, maxCtx: c.maxCtx, source: '', checked: '' }
}
