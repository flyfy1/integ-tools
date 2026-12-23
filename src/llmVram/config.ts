// Reads a Hugging Face config.json into cache groups. Used by the paste box in the browser and by
// scripts/update-vram-models.ts, so the listed models and pasted ones go through the same code.
import type { KvGroup } from './calc.ts'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>
export type Parsed = {
  name: string
  groups: KvGroup[]
  stateBytes: number
  maxCtx: number
  estParams: number | null // only for plain dense / MoE layouts
  warnings: string[] // non-empty: the cache figure is an upper bound or a guess
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined)
const n = (v: number) => v.toLocaleString('en-US')

// Cache layouts this calculator does not model. Seeing one means "treat every layer as a full layer and say so".
const UNMODELLED: [string, string][] = [
  ['compress_ratios', 'compressed attention'],
  ['indexer_types', 'an attention indexer'],
  ['index_topk', 'an attention indexer'],
  ['sparse_attention_config', 'sparse attention'],
  ['linear_attn_config', 'linear attention layers'],
  ['kv_source_layers', 'layers that share a cache'],
  ['mamba_num_heads', 'Mamba layers'],
  ['mamba_d_state', 'Mamba layers'],
  ['ssm_state_size', 'state-space layers'],
  ['swa_num_attention_heads', 'its own sliding-window layout'],
]

// Any other setting whose name suggests an attention or cache change also triggers a warning, so a new layout is
// never read as a plain one in silence. These names are known not to change the cache size.
const SUSPECT = /attn|attention|compress|index|ssm|mamba|share|hash|state|conv|sparse|latent|hybrid|dsa|memory|swa|recurrent|pattern|kv_/i
const HARMLESS = /^(n_kv_heads|decoder_sparse_step|full_attn_mod|num_(attention_heads|(global_)?key_value_heads)|attention_(bias|dropout|multiplier|k_eq_v)|attn_(output_gate|logit_softcapping|pdrop|implementation)|_attn_implementation|query_pre_attn_scalar|use_(gated|bidirectional)_attention|full_attention_interval|(moe_)?shared_(expert_)?intermediate_size|(n|num)_shared_experts|kv_(channels|lora_rank)|num_kv_shared_layers|mamba_ssm_dtype|linear_\w+|indexer_(budget|compress_ratio|head_dim|kv_heads|n_heads)|ple_\w+|cross_attention_hidden_size|add_cross_attention|output_(attentions|hidden_states)|_?sliding_window_pattern)$/

export function parseConfig(input: unknown): Parsed {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('This is not a config.json object.')
  const root = input as Json
  const c: Json = root.text_config && typeof root.text_config === 'object' ? root.text_config : root
  const layers = num(c.num_hidden_layers) ?? num(c.n_layer) ?? num(c.n_layers)
  const heads = num(c.num_attention_heads) ?? num(c.n_head) ?? num(c.n_heads)
  const hidden = num(c.hidden_size) ?? num(c.n_embd) ?? num(c.dim)
  if (!layers || !heads) throw new Error('No num_hidden_layers or num_attention_heads found. Paste the whole config.json.')
  if (layers > 2000) throw new Error('num_hidden_layers looks wrong.')
  const headDim = num(c.head_dim) ?? (hidden ? hidden / heads : undefined)
  if (!headDim) throw new Error('No head_dim or hidden_size found.')
  const kvHeads = num(c.num_key_value_heads) ?? num(c.n_kv_heads) ?? heads
  const loops = num(c.num_loops) ?? 1
  const maxCtx = num(c.max_position_embeddings) ?? num(c.n_positions) ?? 131072
  const window = num(c.sliding_window)
  const warnings: string[] = []
  const groups: KvGroup[] = []
  let stateBytes = 0

  const seen = new Set(UNMODELLED.filter(([k]) => c[k] !== undefined && c[k] !== null).map(([, what]) => what))
  if (seen.size) warnings.push(`This model uses ${[...seen].join(', ')}, not modelled here. Every layer is counted as a full layer, so the cache figure is a rough upper bound.`)

  else {
    const odd = Object.keys(c).filter((k) => SUSPECT.test(k) && !HARMLESS.test(k) && c[k] && !(Array.isArray(c[k]) && !c[k].length) && !(k === 'attn_type_list' && c[k].every((x: unknown) => x === 1)))
    if (odd.length) warnings.push(`This config has settings that are not recognised here (${odd.slice(0, 3).join(', ').slice(0, 90)}) and may change the cache. Treat the cache figure as a guess.`)
  }

  const add = (kind: 'full' | 'window', count: number, elems: number, label: string) => {
    if (count > 0) groups.push({ kind, layers: count, elems, ...(kind === 'window' ? { window } : {}), label })
  }

  if (num(c.kv_lora_rank)) {
    // Multi-head latent attention: one compressed vector plus the rotary part per token (llama.cpp caches these as K, no V)
    const elems = c.kv_lora_rank + (num(c.qk_rope_head_dim) ?? 0)
    add('full', layers, elems, `${layers} layers × (${c.kv_lora_rank} + ${num(c.qk_rope_head_dim) ?? 0}) latent values`)
  } else {
    let types: string[] = Array.isArray(c.layer_types) ? c.layer_types.map(String) : []
    const pattern = num(c.sliding_window_pattern) ?? num(c._sliding_window_pattern)
    if (!types.length && window && pattern) types = Array.from({ length: layers }, (_, i) => ((i + 1) % pattern ? 'sliding_attention' : 'full_attention'))
    if (!types.length) {
      types = Array(layers).fill('full_attention')
      if (window && window < maxCtx && c.use_sliding_window !== false && !seen.size)
        warnings.push('The config names a sliding window but not which layers use it. Every layer is counted as a full layer, so long contexts may need less than shown.')
    }
    // The last num_kv_shared_layers reuse an earlier layer's cache and hold none of their own (Gemma 4 E2B/E4B)
    types = types.slice(0, layers - (num(c.num_kv_shared_layers) ?? 0))
    const count = (t: string) => types.filter((x) => x === t).length
    const linear = num(c.linear_num_value_heads) && num(c.linear_key_head_dim) ? count('linear_attention') : 0
    const sliding = window ? count('sliding_attention') : 0
    const known = count('full_attention') + linear + sliding
    if (known < types.length && !seen.size)
      warnings.push(`${types.length - known} layers use an attention type that is not modelled here. They are counted as full layers, so the cache figure is a rough upper bound.`)
    const full = types.length - linear - sliding
    const gHeads = num(c.num_global_key_value_heads) ?? kvHeads
    const gDim = num(c.global_head_dim) ?? headDim
    const x = loops > 1 ? `${loops} passes × ` : ''
    add('full', full * loops, gHeads * gDim * 2, `${x}${full} full layers × ${gHeads} KV heads × ${gDim} × 2`)
    add('window', sliding * loops, kvHeads * headDim * 2, `${x}${sliding} window layers (${n(window ?? 0)} tokens) × ${kvHeads} KV heads × ${headDim} × 2`)
    if (num(c.indexer_head_dim) && num(c.indexer_compress_ratio))
      // Qwen4 sparse attention also caches a raw and a pooled indexer key per token
      add('full', full, c.indexer_head_dim * 2, `${full} indexer caches × ${c.indexer_head_dim} × 2`)
    if (linear) {
      // Gated DeltaNet: fixed-size state per layer, kept as 32-bit floats
      const vd = num(c.linear_value_head_dim) ?? c.linear_key_head_dim
      const state = c.linear_num_value_heads * c.linear_key_head_dim * vd
      const conv = ((num(c.linear_conv_kernel_dim) ?? 1) - 1) * (2 * (num(c.linear_num_key_heads) ?? 0) * c.linear_key_head_dim + c.linear_num_value_heads * vd)
      stateBytes = linear * (state + conv) * 4
    }
  }

  const name = String(root._name_or_path || root.model_type || 'Pasted model').slice(0, 60)
  return { name, groups, stateBytes, maxCtx, estParams: estimateParams(c, layers, heads, kvHeads, headDim, hidden), warnings }
}

/** Parameter count of a plain transformer (dense or MoE, gated feed-forward). null when the layout is anything else. */
function estimateParams(c: Json, layers: number, heads: number, kvHeads: number, headDim: number, h?: number): number | null {
  const ff = num(c.intermediate_size)
  const vocab = num(c.vocab_size)
  const special = c.kv_lora_rank || c.global_head_dim || c.ngram_size || c.linear_num_value_heads || c.vocab_size_per_layer_input || UNMODELLED.some(([k]) => c[k] != null)
  if (!h || !vocab || special) return null
  const attn = h * headDim * (2 * heads + 2 * kvHeads)
  const experts = num(c.num_experts) ?? num(c.n_routed_experts) ?? num(c.num_local_experts)
  const moeFf = num(c.moe_intermediate_size) ?? ff
  const dense = experts ? Math.min(layers, c.first_k_dense_replace ?? 0) : layers
  if (dense && !ff) return null
  const moe = experts && moeFf ? (experts + (num(c.n_shared_experts) ?? 0)) * 3 * h * moeFf + experts * h : 0
  return vocab * h * (c.tie_word_embeddings === true ? 1 : 2) + layers * attn + dense * 3 * h * (ff ?? 0) + (layers - dense) * moe
}
