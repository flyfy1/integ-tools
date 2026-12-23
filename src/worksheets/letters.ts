// Text → pen strokes. Both alphabets are single-line letters (scripts/build-worksheet-fonts.py), 1000 units from the
// baseline to the top line, so a dashed stroke is one row of dashes and the guides sit where the letters really are.
import type * as HarfBuzz from 'harfbuzzjs'

/** Distances from the baseline, measured on the letters themselves. */
export type Metrics = { base: number; x: number; cap: number; desc: number }
/** Strokes as x,y,x,y…; y grows upwards. A dot is a stroke with one point. */
export type Word = { lines: number[][]; x0: number; x1: number; y0: number; y1: number }
export type Letters = { metrics: Metrics; has: (char: string) => boolean; write: (text: string) => Word }

type Packed = number[]
export type PrintData = Metrics & { letters: Record<string, [number, ...Packed[]]> }
export type CursiveData = Metrics & { chars: string; glyphs: Packed[][] }

/** First point absolute, the rest as steps. */
function unpack(line: Packed, dx: number, dy: number): number[] {
  const out = [line[0] + dx, line[1] + dy]
  for (let i = 2; i < line.length; i += 2) out.push(out[i - 2] + line[i], out[i - 1] + line[i + 1])
  return out
}
function word(lines: number[][]): Word {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (const l of lines) for (let i = 0; i < l.length; i += 2) {
    x0 = Math.min(x0, l[i]); x1 = Math.max(x1, l[i]); y0 = Math.min(y0, l[i + 1]); y1 = Math.max(y1, l[i + 1])
  }
  return lines.length ? { lines, x0, x1, y0, y1 } : { lines, x0: 0, x1: 0, y0: 0, y1: 0 }
}
const cached = (write: (text: string) => Word) => {
  const seen = new Map<string, Word>()
  return (text: string) => { let w = seen.get(text); if (!w) { if (seen.size > 2000) seen.clear(); seen.set(text, w = write(text)) } return w }
}

export function printLetters(data: PrintData): Letters {
  return {
    metrics: data, has: (c) => c in data.letters,
    write: cached((text) => {
      const lines: number[][] = []
      let x = 0
      for (const c of text) { const [advance, ...glyph] = data.letters[c] ?? [0]; for (const l of glyph) lines.push(unpack(l, x, 0)); x += advance }
      return word(lines)
    }),
  }
}

/** HarfBuzz applies the font's own joining rules: which form of a letter follows b, o, v, w or a capital. */
export function cursiveLetters(data: CursiveData, hb: typeof HarfBuzz, font: ArrayBuffer | Uint8Array): Letters {
  const chars = new Set(data.chars), face = new hb.Font(new hb.Face(new hb.Blob(font)))
  return {
    metrics: data, has: (c) => chars.has(c),
    write: cached((text) => {
      const buffer = new hb.Buffer()
      buffer.addText(text); buffer.guessSegmentProperties(); hb.shape(face, buffer)
      const at = buffer.getGlyphPositions(), lines: number[][] = []
      let x = 0
      buffer.getGlyphInfos().forEach((g, i) => {
        const p = at[i]
        for (const l of data.glyphs[g.codepoint] ?? []) lines.push(unpack(l, x + (p.xOffset ?? 0), p.yOffset ?? 0))
        x += (p.xAdvance ?? 0) + (text[g.cluster] === ' ' ? 170 : 0) // the lead-in strokes of b, f, h, k, l eat into the font's own space
      })
      return word(lines)
    }),
  }
}

const same: Record<string, string> = { '\u02bb': '‘', '\u02bc': '’', '\u02b9': '’', '`': '‘', '\u00b4': '’', '\u2010': '-', '\u2011': '-', '\u2212': '-' }
const unseen = /[\p{Cc}\p{Cf}\ufe0e\ufe0f]/u
/** Text the alphabet can write, and the characters it cannot (accents typed as separate marks are combined first). */
export function clean(text: string, letters: Letters): { text: string; missing: string[] } {
  const missing: string[] = []
  let out = ''
  for (const c0 of text.normalize('NFC')) {
    const c = /\s/.test(c0) ? ' ' : same[c0] && !letters.has(c0) ? same[c0] : c0
    if (letters.has(c)) out += c
    else if (!unseen.test(c)) missing.push(/\p{M}/u.test(c) ? `\u25cc${c}` : c)
  }
  return { text: out.replace(/ +/g, ' ').trim(), missing }
}
