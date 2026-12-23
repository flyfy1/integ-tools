// npm run vram-models [-- <id>…]: rebuilds src/llmVram/data/models.json from model-list.json next to it.
// Reads only public metadata: config.json, and the safetensors headers (tensor names and shapes) through range
// requests. No weights are downloaded.
import { readFileSync, writeFileSync } from 'node:fs'
import { parseConfig } from '../src/llmVram/config.ts'
import { QUANTS, type Model } from '../src/llmVram/calc.ts'

type Entry = { id: string; name: string; repo: string; moe?: string; mirror?: boolean; mtp?: boolean; fixed?: Model['fixed']; params?: number; gguf?: string; note?: string }
const file = (f: string) => new URL(`../src/llmVram/data/${f}`, import.meta.url)
const list: Entry[] = JSON.parse(readFileSync(file('model-list.json'), 'utf8'))
const old: Model[] = (() => { try { return JSON.parse(readFileSync(file('models.json'), 'utf8')) } catch { return [] } })()
const only = process.argv.slice(2)
const today = new Date().toISOString().slice(0, 10)

async function get(url: string, range?: string) {
  const r = await fetch(url, range ? { headers: { Range: `bytes=${range}` } } : undefined)
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r
}

async function countParams(repo: string, layers: number, mtp: boolean) {
  const base = `https://huggingface.co/${repo}/resolve/main/`
  const tree = (await (await get(`https://huggingface.co/api/models/${repo}/tree/main`)).json()) as { path: string }[]
  const files = tree.map((f) => f.path).filter((p) => p.endsWith('.safetensors') && !p.startsWith('consolidated'))
  let text = 0
  let table = 0
  for (let i = 0; i < files.length; i += 8) {
    await Promise.all(files.slice(i, i + 8).map(async (p) => {
      const len = Number(new DataView(await (await get(base + p, '0-7')).arrayBuffer()).getBigUint64(0, true))
      const head = (await (await get(base + p, `8-${7 + len}`)).json()) as Record<string, { shape: number[] }>
      for (const [k, v] of Object.entries(head)) {
        if (k === '__metadata__' || /visual|vision|audio|mm_proj|multi_modal|multimodal|patch|qscale/.test(k)) continue
        const count = v.shape.reduce((a, b) => a * b, 1)
        const layer = Number(/layers\.(\d+)\./.exec(k)?.[1] ?? -1)
        if (/ple_embedding|embed_tokens_per_layer/.test(k)) table += count
        else if ((/mtp|nextn/.test(k) || layer >= layers) && !mtp) continue // drafting head, not in the GGUF files
        else text += count
      }
    }))
  }
  return { text, table }
}

const BLOCK: Record<number, [number, number]> = { 1: [2, 1], 2: [18, 32], 3: [20, 32], 6: [22, 32], 7: [24, 32], 8: [34, 32], 10: [84, 256], 11: [110, 256], 12: [144, 256], 13: [176, 256], 14: [210, 256], 20: [18, 32], 23: [136, 256], 30: [2, 1] }
/** Size of the per-layer lookup table in a GGUF file, from its header (0 when the file has none). */
async function tableSize(url: string): Promise<number> {
  const b = Buffer.from(await (await get(url, '0-39999999')).arrayBuffer())
  let p = 8
  const u32 = () => { p += 4; return b.readUInt32LE(p - 4) }
  const u64 = () => { p += 8; return Number(b.readBigUInt64LE(p - 8)) }
  const str = () => { const n = u64(); p += n; return b.toString('utf8', p - n, p) }
  const SIZE: Record<number, number> = { 0: 1, 1: 1, 2: 2, 3: 2, 4: 4, 5: 4, 6: 4, 7: 1, 10: 8, 11: 8, 12: 8 }
  const skip = (t: number): void => {
    if (t === 8) { str(); return }
    if (t === 9) { const et = u32(); const n = u64(); if (et === 8 || et === 9) for (let i = 0; i < n; i++) skip(et); else p += n * SIZE[et]; return }
    p += SIZE[t]
  }
  const tensors = u64()
  const kvs = u64()
  for (let i = 0; i < kvs; i++) { str(); skip(u32()) }
  for (let i = 0; i < tensors; i++) {
    const name = str()
    let n = 1
    for (let d = u32(); d > 0; d--) n *= u64()
    const type = u32()
    p += 8
    if (name === 'per_layer_token_embd.weight') {
      if (!BLOCK[type]) throw new Error(`unknown tensor type ${type} in ${url}`)
      return (n * BLOCK[type][0]) / BLOCK[type][1]
    }
  }
  return 0
}

async function ggufSizes(repo: string, hasTable: boolean): Promise<Model['gguf']> {
  const tree = (await (await get(`https://huggingface.co/api/models/${repo}/tree/main?recursive=1`)).json()) as { path: string; size: number }[]
  const files: Record<string, number> = {}
  const table: Record<string, number> = {}
  for (const { id } of QUANTS) {
    if (id === 'F16') continue
    const all = tree.filter((f) => new RegExp(`[-.]${id}(-\\d{5}-of-\\d{5})?\\.gguf$`).test(f.path) && !/mmproj|mtp|dflash|dspark|imatrix/i.test(f.path))
    const plain = all.filter((f) => !f.path.includes('UD-')) // prefer the standard file over a "dynamic" one
    const use = plain.length ? plain : all
    if (!use.length) continue
    files[id] = use.reduce((a, f) => a + f.size, 0)
    if (hasTable) {
      table[id] = 0
      for (const f of use) table[id] += await tableSize(`https://huggingface.co/${repo}/resolve/main/${f.path}`)
      if (!table[id]) throw new Error(`${repo} ${id}: lookup table not found`)
      files[id] -= table[id]
    }
  }
  return { url: `https://huggingface.co/${repo}`, files, ...(hasTable ? { table } : {}) }
}

const out: Model[] = []
for (const e of list) {
  const before = old.find((m) => m.id === e.id)
  if (only.length && !only.includes(e.id)) { if (before) out.push(before); continue }
  const config = await (await get(`https://huggingface.co/${e.repo}/resolve/main/config.json`)).json()
  const p = parseConfig(config)
  if (p.warnings.length) throw new Error(`${e.id}: ${p.warnings.join(' ')}`) // only list what the maths covers
  const c = config.text_config ?? config
  const { text, table } = e.params ? { text: e.params, table: 0 } : await countParams(e.repo, c.num_hidden_layers, !!e.mtp)
  const gguf = e.gguf ? await ggufSizes(e.gguf, table > 0) : undefined
  out.push({
    id: e.id, name: e.name, params: text, ...(table ? { tableParams: table } : {}), ...(e.moe ? { moe: e.moe } : {}),
    ...(e.fixed ? { fixed: e.fixed } : {}), ...(gguf ? { gguf } : {}), groups: p.groups, stateBytes: p.stateBytes, maxCtx: p.maxCtx,
    source: `https://huggingface.co/${e.repo}/blob/main/config.json`, ...(e.mirror ? { mirror: true } : {}), checked: today, ...(e.note ? { note: e.note } : {}),
  })
  console.log(e.id, (text / 1e9).toFixed(3), table ? `+ table ${(table / 1e9).toFixed(3)}` : '', p.maxCtx, p.groups.map((g) => g.label).join(' | '), p.stateBytes)
}
writeFileSync(file('models.json'), JSON.stringify(out, null, 1) + '\n')
console.log(`${out.length} models`)
