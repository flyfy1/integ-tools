// Loads the calculator on its own page only. The model data, the maths, the UI and one language file are separate
// chunks; nothing here may import them statically, or every tool page would download them.
import { useEffect, useState } from 'react'
import type { Locale } from '../i18n'
import type { VramText } from './text/type.ts'

export const VRAM_SLUG = 'llm-vram-calculator'
type Ui = typeof import('./VramTool')
const texts: Record<Locale, () => Promise<{ default: VramText }>> = {
  en: () => import('./text/en.ts'), zh: () => import('./text/zh.ts'), es: () => import('./text/es.ts'), hi: () => import('./text/hi.ts'),
  ar: () => import('./text/ar.ts'), ja: () => import('./text/ja.ts'), id: () => import('./text/id.ts'),
}
let ui: Ui | undefined
const loaded: Partial<Record<Locale, VramText>> = {}

export async function loadVram(locale: Locale) {
  const [a, b] = await Promise.all([ui ?? import('./VramTool'), loaded[locale] ? { default: loaded[locale] } : texts[locale]()])
  ui = a
  loaded[locale] = b.default
}

export function LlmVram({ locale, part }: { locale: Locale; part: 'tool' | 'article' | 'faq' }) {
  const [, ready] = useState(0)
  const [failed, setFailed] = useState(false)
  const text = loaded[locale]
  useEffect(() => {
    if (ui && loaded[locale]) return
    let live = true
    loadVram(locale).then(() => { if (live) ready((n) => n + 1) }, () => { if (live) setFailed(true) })
    return () => { live = false }
  }, [locale])
  if (ui && text) {
    const Part = part === 'tool' ? ui.VramTool : part === 'article' ? ui.VramArticle : ui.VramFaq
    return <Part T={text} />
  }
  return part === 'tool' ? <section className="workbench" style={{ minHeight: 640 }} aria-busy={!failed}>{failed && <a href={location.href}>↻</a>}</section> : null
}
