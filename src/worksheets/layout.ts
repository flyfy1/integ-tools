// Rows, repeats and page breaks. Everything is in points (1/72 inch), y grows downwards; the preview, the print view
// and the PDF all draw the same Sheet.
import { clean, type Letters, type Word } from './letters.ts'

export const MM = 72 / 25.4
export const PAPERS = { letter: [612, 792], a4: [595.28, 841.89] } as const
export type Settings = {
  paper: keyof typeof PAPERS; landscape: boolean
  style: 'dashed' | 'gray' | 'empty' // empty: only the solid example, nothing to trace
  guides: 'full' | 'base' | 'none'
  size: number // capital height in mm
  repeat: number // copies in a row at most; 0 = as many as fit
  trace: number // rows to trace below the example row; 0 = fill the page (only with one entry per page)
  blank: number // empty rows after them
  example: boolean // the first copy is solid
  each: boolean // every entry starts a new page
  heading: boolean // "Name ____ Date ____"
}
export type Look = 'solid' | 'dashed' | 'gray'
/** Pen strokes ready to draw, relative to the start of the baseline. */
export type Shape = { lines: number[][]; width: number; gray: number }
export type Row = { y: number; cap: number; mid: number; desc: number }
export type Page = { rows: Row[]; marks: { shape: number; x: number; y: number }[]; fields: { x0: number; x1: number; y: number }[] }
export type Sheet = { width: number; height: number; left: number; right: number; pages: Page[]; shapes: Shape[]; missing: string[]; skipped: string[] }

const MARGIN = 36, SHRINK = 0.6
export const penWidth = (cap: number) => Math.min(3.4, Math.max(0.9, cap * 0.055))

/** Cuts a stroke into dashes that start and end on its ends, so corners and joins stay visible. */
export function dash(line: number[], on: number, period: number): number[][] {
  const at = [0]
  for (let i = 2; i < line.length; i += 2) at.push(at[at.length - 1] + Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]))
  const total = at[at.length - 1]
  if (total <= on * 1.5) return [line]
  const n = Math.max(1, Math.round((total - on) / period)), step = (total - on) / n, out: number[][] = []
  const point = (d: number, i: number) => { const t = (d - at[i]) / (at[i + 1] - at[i] || 1); return [line[2 * i] + t * (line[2 * i + 2] - line[2 * i]), line[2 * i + 1] + t * (line[2 * i + 3] - line[2 * i + 1])] }
  let i = 0
  for (let k = 0; k <= n; k++) {
    const from = k * step, to = Math.min(total, from + on)
    while (i < at.length - 2 && at[i + 1] <= from) i++
    const piece = point(from, i)
    let j = i
    while (j < at.length - 2 && at[j + 1] < to) { j++; piece.push(line[2 * j], line[2 * j + 1]) }
    piece.push(...point(to, j)); out.push(piece)
  }
  return out
}

/** One entry broken into lines at a scale where nothing is wider than the page. */
export function fit(text: string, letters: Letters, scale: number, width: number): { lines: string[]; scale: number } {
  const wide = (t: string) => { const w = letters.write(t); return w.x1 - w.x0 }
  const all = wide(text)
  if (all * scale <= width) return { lines: [text], scale }
  const parts = text.split(/(?<=-)(?=\S)| /), joined = (a: string, b: string) => (a.endsWith('-') && text.includes(a.slice(a.lastIndexOf(' ') + 1) + b) ? a + b : `${a} ${b}`)
  if (parts.length < 2 || (parts.length < 4 && all * scale * SHRINK <= width)) return { lines: [text], scale: width / all }
  const s = Math.min(scale, width / Math.max(...parts.map(wide))), lines = [parts[0]]
  for (const p of parts.slice(1)) {
    const longer = joined(lines[lines.length - 1], p)
    if (wide(longer) * s <= width) lines[lines.length - 1] = longer
    else lines.push(p)
  }
  return { lines, scale: s }
}

export function layout(entries: string[], letters: Letters, set: Settings, label?: { letters: Letters; name: string; date: string }): Sheet {
  const [w, h] = PAPERS[set.paper], width = set.landscape ? h : w, height = set.landscape ? w : h
  const left = MARGIN + 4, right = width - MARGIN - 4, inner = right - left, top0 = MARGIN + (set.heading ? 34 : 0), bottom = height - MARGIN
  const { base, x: mid, cap, desc } = letters.metrics, unit = cap - base
  const shapes: Shape[] = [], known = new Map<string, number>(), missing = new Set<string>(), skipped: string[] = [], pages: Page[] = []

  const shape = (from: Letters, text: string, scale: number, look: Look) => {
    const key = `${look}|${scale}|${from === letters}|${text}`
    let id = known.get(key)
    if (id === undefined) {
      const word = from.write(text), pen = penWidth(scale * (from.metrics.cap - from.metrics.base)), b = from.metrics.base
      let lines = word.lines.map((l) => l.map((v, i) => (i % 2 ? (b - v) * scale : (v - word.x0) * scale)))
      const r = pen * 0.35 // dots a little larger than the pen
      const dot = (l: number[]) => Array.from({ length: 9 }, (_, i) => [l[0] + r * Math.cos((i * Math.PI) / 4), l[1] + r * Math.sin((i * Math.PI) / 4)]).flat()
      lines = lines.flatMap((l) => (l.length === 2 ? [dot(l)] : look === 'dashed' ? dash(l, pen * 1.2, pen * 3) : [l]))
      id = shapes.push({ lines, width: look === 'dashed' ? pen * 0.75 : pen, gray: look === 'solid' ? 0.1 : look === 'dashed' ? 0.35 : 0.76 }) - 1
      known.set(key, id)
    }
    return id
  }
  let page: Page | undefined, y = 0
  const open = () => { pages.push((page = { rows: [], marks: [], fields: [] })); y = top0 }

  const block = (text: string) => {
    let { lines, scale } = fit(text, letters, (set.size * MM) / unit, inner)
    let up = 0, pitch = 0, words: Word[] = []
    const measure = () => {
      words = lines.map((l) => letters.write(l))
      const above = Math.max(unit, ...words.map((v) => v.y1 - base)), below = Math.max(base - desc, ...words.map((v) => base - v.y0))
      up = above * scale; pitch = (above + below + unit * 0.16) * scale
    }
    const rowsOn = () => Math.floor((bottom - top0 + unit * 0.16 * scale) / pitch)
    measure()
    // on a page of its own an entry always has room for the example and one copy to trace
    const example = set.example || set.style === 'empty' ? 1 : 0, least = 1 + (set.style === 'empty' ? 0 : example)
    if (set.each) while (lines.length * least > rowsOn()) { ({ lines, scale } = fit(text, letters, scale * 0.92, inner)); measure() } // a very long entry still fits its page
    const n = lines.length, fits = Math.max(1, rowsOn())
    let blank = set.blank, groups = Math.max(1, set.trace + example)
    if (set.each) { // never more than the one page
      groups = Math.min(Math.floor(fits / n), set.trace ? groups : Math.max(least, Math.floor((fits - blank) / n)))
      blank = Math.min(blank, fits - groups * n)
    }

    const row = (line: string | null, first: boolean) => {
      if (!page || y + pitch - unit * 0.16 * scale > bottom + 0.01) open()
      const base_ = y + up
      page!.rows.push({ y: base_, cap: unit * scale, mid: (mid - base) * scale, desc: (base - desc) * scale })
      if (line) {
        const word = letters.write(line), wide = (word.x1 - word.x0) * scale, gap = unit * scale * 0.75
        const most = n > 1 ? 1 : Math.max(1, Math.floor((inner + gap + 0.01) / (wide + gap))), copies = set.repeat ? Math.min(most, set.repeat) : most
        for (let i = 0; i < copies; i++) {
          const look = first && i === 0 ? 'solid' : set.style
          if (look !== 'empty') page!.marks.push({ shape: shape(letters, line, scale, look), x: left + i * (wide + gap), y: base_ })
        }
      }
      y += pitch
    }
    if (set.each) open()
    else {
      // keep a line together with its rows to trace; what is left of the page becomes empty rows
      const together = (groups + set.blank) * pitch
      for (const line of lines) {
        if (page && y + together - unit * 0.16 * scale > bottom + 0.01 && together <= bottom - top0) { while (y + pitch - unit * 0.16 * scale <= bottom + 0.01) row(null, false); open() }
        for (let g = 0; g < groups; g++) row(line, example > 0 && g === 0)
        for (let b = 0; b < set.blank; b++) row(null, false)
      }
      return () => { while (y + pitch - unit * 0.16 * scale <= bottom + 0.01) row(null, false) }
    }
    for (let g = 0; g < groups; g++) for (const line of lines) row(line, example > 0 && g === 0)
    for (let b = 0; b < blank; b++) row(null, false)
    if (!set.trace) while (y + pitch - unit * 0.16 * scale <= bottom + 0.01) row(null, false)
    return undefined
  }

  let finish: (() => void) | undefined
  for (const entry of entries) {
    if (!entry.trim()) continue
    const c = clean(entry, letters)
    c.missing.forEach((m) => missing.add(m))
    if (c.text) finish = block(c.text)
    else skipped.push(entry.trim())
  }
  finish?.()
  if (!pages.length) { // nothing to write yet: ruled paper
    open()
    const scale = (set.size * MM) / unit, pitch = (unit * 1.16 + base - desc) * scale
    for (y += unit * scale; y + (base - desc) * scale <= bottom; y += pitch) page!.rows.push({ y, cap: unit * scale, mid: (mid - base) * scale, desc: (base - desc) * scale })
  }
  for (const p of pages) { // share the leftover space between the rows
    const last = p.rows[p.rows.length - 1], spare = Math.min(bottom - last.y - last.desc, p.rows.length * last.cap * 0.25)
    if (spare > 0 && p.rows.length > 1) {
      const step = spare / (p.rows.length - 1), from = p.rows.map((r) => r.y)
      p.rows.forEach((r, i) => { r.y += i * step })
      for (const m of p.marks) m.y += from.indexOf(m.y) * step
    }
    if (set.heading && label) {
      const s = 11 / (label.letters.metrics.cap - label.letters.metrics.base), size = (t: string) => { const v = label.letters.write(t); return (v.x1 - v.x0) * s }
      const line = MARGIN + 14, dateAt = left + inner * 0.64
      p.marks.push({ shape: shape(label.letters, label.name, s, 'solid'), x: left, y: line }, { shape: shape(label.letters, label.date, s, 'solid'), x: dateAt, y: line })
      p.fields = [{ x0: left + size(label.name) + 6, x1: dateAt - 14, y: line }, { x0: dateAt + size(label.date) + 6, x1: right, y: line }]
    }
  }
  return { width, height, left, right, pages, shapes, missing: [...missing], skipped }
}

export type Line = { x0: number; x1: number; y: number; color: [number, number, number]; width: number; dash?: [number, number] }
const BLUE: [number, number, number] = [0.45, 0.65, 0.85], RED: [number, number, number] = [0.86, 0.42, 0.42]
/** The ruling of a page; the middle line is dashed, the baseline stands out. */
export function guides(sheet: Sheet, page: Page, kind: Settings['guides']): Line[] {
  const x0 = sheet.left - 4, x1 = sheet.right + 4, out: Line[] = page.fields.map((f) => ({ ...f, color: [0.5, 0.5, 0.5], width: 0.6 }))
  if (kind === 'none') return out
  for (const r of page.rows) {
    if (kind === 'full') out.push({ x0, x1, y: r.y - r.cap, color: BLUE, width: 0.6 }, { x0, x1, y: r.y - r.mid, color: BLUE, width: 0.6, dash: [5, 4] })
    out.push({ x0, x1, y: r.y, color: kind === 'full' ? RED : BLUE, width: 0.8 })
  }
  return out
}

/** A pasted class list: one name per line, or one line with commas or semicolons. Numbering and bullets are dropped. */
export function names(text: string): string[] {
  const lines = text.split(/\r?\n/).map((l) => l.replace(/^\s*(?:\d{1,3}[.)\t]|[-•*–](?=\s))\s*/, '').replace(/\t+/g, ' ').trim()).filter(Boolean)
  return lines.length === 1 ? lines[0].split(/\s*[,;，；、]\s*/).filter(Boolean) : lines
}
