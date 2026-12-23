// Memory arithmetic. Everything is in bytes; "GB" on the page means 1024^3, the way cards and Macs are sold.
export const GB = 1024 ** 3

/**
 * One kind of cache layer. `elems` is the number of cached values per token in each layer (keys + values).
 *  full:   grows with the whole context
 *  window: sliding-window layer, stops growing at `window` tokens
 */
export type KvGroup = { kind: 'full' | 'window'; layers: number; elems: number; window?: number; label: string }

export type Model = {
  id: string
  name: string
  params: number // text-decoder parameters that a GGUF file holds, without the lookup table below
  tableParams?: number // per-layer / n-gram embedding table: llama.cpp keeps it in system memory, not on the GPU
  moe?: string // "35B total, 3B active"
  fixed?: { label: string; bytes: number; url: string } // released only in its own low-bit format
  // Sizes of published GGUF files by level, without the lookup table (its size is in `table`)
  gguf?: { url: string; files: Record<string, number>; table?: Record<string, number> }
  groups: KvGroup[]
  stateBytes: number // fixed-size recurrent state of linear-attention layers
  maxCtx: number
  source: string
  mirror?: boolean
  checked: string
  note?: string
}

export type Quant = { id: string; bpw: number; tableBpw: number }

// Bits per weight, measured on Llama 3.1 8B by the llama.cpp project (tools/quantize/README.md).
// tableBpw: the format the published Qwen4 files use for the lookup table at that level.
export const QUANTS: Quant[] = [
  { id: 'F16', bpw: 16.0005, tableBpw: 16 },
  { id: 'Q8_0', bpw: 8.5008, tableBpw: 8.5 },
  { id: 'Q6_K', bpw: 6.5633, tableBpw: 8.5 },
  { id: 'Q5_K_M', bpw: 5.7036, tableBpw: 6 },
  { id: 'Q4_K_M', bpw: 4.8944, tableBpw: 4.5 },
  { id: 'IQ4_XS', bpw: 4.4597, tableBpw: 4.5 },
  { id: 'Q3_K_M', bpw: 3.996, tableBpw: 4.5 },
  { id: 'Q2_K', bpw: 3.1593, tableBpw: 4.5 },
]
export const quant = (id: string) => QUANTS.find((q) => q.id === id) ?? QUANTS[4]

// Bytes per cached value: ggml stores q8_0 as 34 bytes and q4_0 as 18 bytes per 32 values.
export const KV_TYPES = { f16: 2, q8_0: 34 / 32, q4_0: 18 / 32 } as const
export type KvType = keyof typeof KV_TYPES

export const UBATCH = 512 // llama.cpp default physical batch
export const COMPUTE = 0.5 * GB // allowance for work buffers, per device
export const MARGIN = 1 * GB // free memory we call "room to spare", per device (llama.cpp --fit-target default)

const pad = (n: number, to: number) => Math.ceil(n / to) * to

/** Tokens a layer keeps. Same rule as llama_kv_cache_iswa: window + one batch, rounded up to 256 cells. */
export function cells(g: KvGroup, ctx: number, ubatch = UBATCH): number {
  return g.kind === 'window' && g.window ? Math.min(ctx, pad(g.window + ubatch, 256)) : ctx
}

export function kvBytes(groups: KvGroup[], ctx: number, type: KvType, ubatch = UBATCH): number {
  return groups.reduce((sum, g) => sum + g.layers * g.elems * cells(g, ctx, ubatch), 0) * KV_TYPES[type]
}

export const formulaBytes = (m: Pick<Model, 'params'>, q: Quant) => (m.params * q.bpw) / 8
/** The published file's size when there is one, else parameters × bits per weight. */
export const weightBytes = (m: Model, q: Quant) => m.fixed?.bytes ?? m.gguf?.files[q.id] ?? formulaBytes(m, q)
export const tableBytes = (m: Model, q: Quant) => m.gguf?.table?.[q.id] ?? ((m.tableParams ?? 0) * q.tableBpw) / 8

export type Need = { weights: number; kv: number; overhead: number; total: number; ctx: number; table: number }

export function need(m: Model, q: Quant, ctx: number, type: KvType, devices = 1, tableOnGpu = false): Need {
  const used = Math.min(ctx, m.maxCtx)
  const table = tableBytes(m, q)
  const weights = weightBytes(m, q) + (tableOnGpu ? table : 0)
  const kv = kvBytes(m.groups, used, type) + m.stateBytes
  const overhead = COMPUTE * devices
  return { weights, kv, overhead, total: weights + kv + overhead, ctx: used, table }
}

export type Fit = 'room' | 'tight' | 'no'
export function fit(total: number, capacity: number, devices = 1): Fit {
  if (total + MARGIN * devices <= capacity) return 'room'
  return total <= capacity ? 'tight' : 'no'
}
