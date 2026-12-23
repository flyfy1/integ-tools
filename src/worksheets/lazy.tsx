// The practice sheet pages (name tracing, cursive). The layout, the letters and one language file are separate chunks,
// and the letter data and HarfBuzz load on these pages only; nothing here may import them statically.
import { useEffect, useState } from 'react'
import type { Locale } from '../i18n'
import type { SheetKind, WorksheetText } from './text/type.ts'

export const WORKSHEETS: Record<string, SheetKind> = { 'name-tracing-generator': 'names', 'cursive-worksheet-generator': 'cursive' }
type Ui = typeof import('./WorksheetTool')
const texts: Record<Locale, () => Promise<{ default: WorksheetText }>> = {
  en: () => import('./text/en.ts'), zh: () => import('./text/zh.ts'), es: () => import('./text/es.ts'), hi: () => import('./text/hi.ts'),
  ar: () => import('./text/ar.ts'), ja: () => import('./text/ja.ts'), id: () => import('./text/id.ts'),
}
let ui: Ui | undefined
const loaded: Partial<Record<Locale, WorksheetText>> = {}

export async function loadWorksheets(locale: Locale) {
  const [a, b] = await Promise.all([ui ?? import('./WorksheetTool'), loaded[locale] ? { default: loaded[locale] } : texts[locale]()])
  ui = a
  loaded[locale] = b.default
}

export function Worksheet({ slug, locale, part }: { slug: string; locale: Locale; part: 'tool' | 'article' | 'faq' }) {
  const [, ready] = useState(0)
  const [failed, setFailed] = useState(false)
  const text = loaded[locale], kind = WORKSHEETS[slug]
  useEffect(() => {
    if (ui && loaded[locale]) return
    let live = true
    loadWorksheets(locale).then(() => { if (live) ready((n) => n + 1) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [locale])
  if (ui && text) {
    const Part = part === 'tool' ? ui.WorksheetTool : part === 'article' ? ui.WorksheetArticle : ui.WorksheetFaq
    return <Part key={kind} T={text} kind={kind} locale={locale} />
  }
  return part === 'tool' ? <section className="workbench" style={{ minHeight: 640 }} aria-busy={!failed}>{failed && <a href={location.href}>↻</a>}</section> : null
}
