// A small PDF writer for a Sheet: pen strokes only, no fonts and no images. A shape used many times is stored once.
import { guides, type Settings, type Shape, type Sheet } from './layout.ts'

const n = (v: number) => String(+v.toFixed(2))
export const pathOf = (lines: number[][], move: string, line: string, flip = 1) => lines.map((l) => {
  const p = l.length === 2 ? [...l, ...l] : l
  let out = ''
  for (let i = 0; i < p.length; i += 2) out += flip ? `${n(p[i])} ${n(-p[i + 1])} ${i ? line : move} ` : `${i ? line : move}${n(p[i])} ${n(p[i + 1])}`
  return out
}).join('')

async function deflate(text: string): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export async function pdf(sheet: Sheet, kind: Settings['guides'], title: string): Promise<Uint8Array> {
  const parts: Uint8Array[] = [], offsets: number[] = [], enc = new TextEncoder()
  let size = 0
  const put = (data: string | Uint8Array) => { const b = typeof data === 'string' ? enc.encode(data) : data; parts.push(b); size += b.length }
  const object = (id: number, body: string) => { offsets[id] = size; put(`${id} 0 obj\n${body}\nendobj\n`) }
  const stream = async (id: number, dict: string, text: string) => {
    const packed = await deflate(text), data = packed ?? enc.encode(text)
    offsets[id] = size
    put(`${id} 0 obj\n<<${dict}/Length ${data.length}${packed ? '/Filter/FlateDecode' : ''}>>\nstream\n`); put(data); put('\nendstream\nendobj\n')
  }
  const H = sheet.height, first = 4, pageAt = (i: number) => first + sheet.shapes.length + i * 2
  put('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n')
  object(1, '<</Type/Catalog/Pages 2 0 R/ViewerPreferences<</PrintScaling/None>>>>')
  object(2, `<</Type/Pages/Count ${sheet.pages.length}/Kids[${sheet.pages.map((_, i) => `${pageAt(i)} 0 R`).join(' ')}]>>`)
  object(3, `<</Title(${title.replace(/[^ -~]|[()\\]/g, '')})/Producer(tools.integ.life)>>`)
  const box = (s: Shape) => { const xs = s.lines.flatMap((l) => l.filter((_, i) => i % 2 === 0)), ys = s.lines.flatMap((l) => l.filter((_, i) => i % 2)); return [Math.min(...xs) - s.width, -Math.max(...ys) - s.width, Math.max(...xs) + s.width, -Math.min(...ys) + s.width].map(n).join(' ') }
  for (const [i, s] of sheet.shapes.entries()) await stream(first + i, `/Type/XObject/Subtype/Form/BBox[${box(s)}]`, `1 J 1 j ${n(s.width)} w ${n(s.gray)} G ${pathOf(s.lines, 'm', 'l')}S`)
  for (const [i, page] of sheet.pages.entries()) {
    const id = pageAt(i), used = [...new Set(page.marks.map((m) => m.shape))]
    object(id, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${n(sheet.width)} ${n(H)}]/Contents ${id + 1} 0 R/Resources<</XObject<<${used.map((s) => `/S${s} ${first + s} 0 R`).join('')}>>>>>>`)
    const lines = guides(sheet, page, kind).map((l) => `${l.color.map(n).join(' ')} RG ${n(l.width)} w [${(l.dash ?? []).join(' ')}] 0 d ${n(l.x0)} ${n(H - l.y)} m ${n(l.x1)} ${n(H - l.y)} l S`)
    await stream(id + 1, '', [...lines, '[] 0 d', ...page.marks.map((m) => `q 1 0 0 1 ${n(m.x)} ${n(H - m.y)} cm /S${m.shape} Do Q`)].join('\n'))
  }
  const count = pageAt(sheet.pages.length), xref = size
  put(`xref\n0 ${count}\n0000000000 65535 f \n${Array.from({ length: count - 1 }, (_, i) => `${String(offsets[i + 1]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${count}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${xref}\n%%EOF\n`)
  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
