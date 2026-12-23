import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GB, fit, kvBytes, need, quant, weightBytes } from '../src/llmVram/calc.ts'
import { parseConfig } from '../src/llmVram/config.ts'
import { DEFAULTS, MODELS, readUrl, toQuery } from '../src/llmVram/state.ts'
import { fileChecks, logChecks } from '../src/llmVram/article.ts'
import { parserMessage, groupLabel } from '../src/llmVram/view.ts'
import en from '../src/llmVram/text/en.ts'
import zh from '../src/llmVram/text/zh.ts'

const M = (id) => MODELS.find((m) => m.id === id)
const mib = (b) => b / 1024 ** 2
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`)

test('KV cache equals the sizes printed in llama.cpp logs (window, hybrid, latent, plain)', () => {
  for (const c of logChecks) near(c.est, c.mib, 0.1)
})

test('Gemma 4 31B: global and window layers match the log, with mixed cache types', () => {
  // ggml-org/llama.cpp#22748: K 8-bit, V 4-bit, 128,000 cells; 1,280 window cells at ubatch 256
  const mixed = (34 / 32 + 18 / 32) / 2 / 2 // relative to 16-bit
  const [full, win] = M('gemma-4-31b').groups
  near(mib(kvBytes([full], 128000, 'f16')) * mixed, 4062.5, 0.1)
  near(mib(kvBytes([win], 128000, 'f16', 256)) * mixed, 406.25, 0.1)
})

test('weights: published file size when there is one, formula otherwise, and the two agree', () => {
  const q = quant('Q4_K_M')
  near(weightBytes(M('llama-3.3-70b'), q) / 1e9, 42.52, 0.01)
  near(weightBytes({ ...M('llama-3.3-70b'), gguf: undefined }, q) / 1e9, 43.16, 0.01)
  // Q8_0 stores nearly everything one way, so a gap there means a wrong parameter count. Gemma 4 E2B/E4B files
  // are the exception: their small per-layer projections stay in 32-bit.
  for (const c of fileChecks) if (c.quant === 'Q8_0') assert.ok(Math.abs(c.off) < (/E[24]B/.test(c.name) ? 5 : 1), `${c.name} ${c.off}%`)
  // Expert layers 704 wide cannot use K formats: the real file must win here
  assert.ok(weightBytes(M('gemma-4-26b-a4b'), quant('Q5_K_M')) > 21e9)
})

test('MoE weights use all parameters, and the Qwen4 table is separate', () => {
  const q = M('qwen4-35b-a3b')
  assert.ok(q.params > 34e9 && q.params < 37e9 && q.tableParams > 20e9)
  const off = need(q, quant('Q4_K_M'), 8192, 'f16')
  const on = need(q, quant('Q4_K_M'), 8192, 'f16', 1, true)
  near((on.total - off.total) / 1e9, 11.52, 0.01) // the published IQ4_NL table file
})

test('context is limited to what the model supports, and a short context never exceeds a window', () => {
  assert.equal(need(M('phi-4'), quant('Q4_K_M'), 131072, 'f16').ctx, 16384)
  const g = M('olmo-3.1-32b').groups
  near(kvBytes(g, 2048, 'f16'), 64 * 2048 * 2048 * 2, 1)
})

test('fit thresholds: 1 GB free per device is room, less is tight', () => {
  assert.equal(fit(23 * GB, 24 * GB), 'room')
  assert.equal(fit(23.5 * GB, 24 * GB), 'tight')
  assert.equal(fit(24.1 * GB, 24 * GB), 'no')
  assert.equal(fit(46.5 * GB, 48 * GB, 2), 'tight')
})

test('pasted config: plain model, with a parameter estimate', () => {
  const p = parseConfig({ model_type: 'llama', num_hidden_layers: 32, num_attention_heads: 32, num_key_value_heads: 8, hidden_size: 4096, intermediate_size: 14336, vocab_size: 128256, max_position_embeddings: 131072 })
  assert.equal(mib(kvBytes(p.groups, 8192, 'f16')), 1024)
  near(p.estParams / 1e9, 8.03, 0.01)
  assert.deepEqual(p.warnings, [])
})

test('pasted config: unknown layouts warn, bad input throws', () => {
  const p = parseConfig({ num_hidden_layers: 43, num_attention_heads: 64, num_key_value_heads: 1, head_dim: 512, compress_ratios: [0, 4] })
  assert.match(p.warnings[0], /not modelled/)
  assert.equal(parserMessage(p.warnings[0], en.ui.paste), en.ui.paste.unmodelled)
  assert.equal(p.estParams, null)
  // NemoChonk's params.json: other key names, sparse attention and a hybrid layer pattern
  const n = parseConfig({ dim: 3072, n_layers: 72, head_dim: 256, n_heads: 16, n_kv_heads: 1, dsa: { topk: 2048 }, hybrid_layer_pattern: 'M-M*E' })
  assert.match(n.warnings[0], /not recognised.*dsa/)
  // LFM3: convolution layers
  const l = parseConfig({ num_hidden_layers: 2, num_attention_heads: 16, hidden_size: 2048, conv_L_cache: 7, layer_types: ['conv', 'full_attention'] })
  assert.ok(l.warnings.length)
  assert.throws(() => parseConfig([]))
  assert.match(parserMessage(n.warnings[0], zh.ui.paste), /dsa/)
  assert.throws(() => parseConfig({ hidden_size: 1 }))
})

test('state survives the URL, defaults stay out of it, bad values fall back', () => {
  assert.equal(toQuery(DEFAULTS), '')
  const s = { ...DEFAULTS, mode: 'fit', model: 'custom', ctx: 32768, custom: { params: 12.5, groups: M('gemma-4-31b').groups, state: 0, maxCtx: 65536 } }
  const back = readUrl(toQuery(s))
  assert.equal(toQuery(back), toQuery(s))
  assert.equal(kvBytes(back.custom.groups, 32768, 'f16'), kvBytes(s.custom.groups, 32768, 'f16'))
  assert.equal(toQuery(readUrl('?mode=x&gpu=<b>&n=99&ctx=5&kv=no')), '?n=8')
})

test('the data file names a source for every model, and its layer descriptions translate', () => {
  assert.equal(groupLabel('30 window layers (1,024 tokens) × 16 KV heads × 256 × 2', zh.ui.groups), '30 层滑动窗口（1,024 token） × 16 个 KV 头 × 256 × 2')
  for (const m of MODELS) for (const g of m.groups) assert.doesNotMatch(groupLabel(g.label, zh.ui.groups), /layers|heads|values|caches|passes/)
  const raw = JSON.parse(readFileSync(new URL('../src/llmVram/data/models.json', import.meta.url), 'utf8'))
  for (const m of raw) assert.ok(/^https:\/\/huggingface\.co\/.+config\.json$/.test(m.source) && m.checked && m.params > 0, m.id)
})

test('hardware choice stays in the address in the model view', () => {
  const s = readUrl('?hw=mac&mac=64&share=70')
  assert.equal(toQuery(readUrl(toQuery({ ...s, mode: 'fit' }))), '?mode=fit&hw=mac&mac=64&share=70')
})

test('editing a custom model does not change the defaults', () => {
  const s = readUrl('')
  s.custom.params = 99
  assert.equal(DEFAULTS.custom.params, 8)
})
