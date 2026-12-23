// Everything the practice sheet pages say, one file per language. {name} marks a value filled in at run time.
// `article` strings may contain <b> and one {link}…{/link}; the rest is plain text.
export type SheetKind = 'names' | 'cursive'
export type WorksheetText = {
  ui: {
    pdf: string; pdfWorking: string; print: string
    pages: string // {n}
    page: string // {i} {n}
    prev: string; next: string; preview: string; loading: string; failed: string; retry: string
    size: string; style: string; dashed: string; gray: string; empty: string
    trace: string; fill: string; blank: string; repeat: string; asMany: string
    lines: string; full: string; base: string; none: string
    paper: string; letter: string; a4: string; direction: string; portrait: string; landscape: string
    more: string; example: string; heading: string; each: string
    missing: string // {chars}
    skipped: string // {names}
    latin: string
    privacy: string
  }
  names: Part; cursive: Part & { samples: string; sentence: string; words: string; alphabet: string }
  fonts: string
}
type Part = {
  input: string; hint: string
  article: { h: string; p: (string | string[])[] }[]
  faq: { q: string; a: string }[]
}
