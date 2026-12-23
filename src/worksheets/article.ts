// The explanation and FAQ below the generator: the page generator writes them into the static pages and the app shows
// the same markup. All of it is our own text.
import type { SheetKind, WorksheetText } from './text/type.ts'

const other: Record<SheetKind, string> = { names: 'cursive-worksheet-generator', cursive: 'name-tracing-generator' }
/** {link}…{/link} in a text goes to the other generator. */
export function articleHtml(T: WorksheetText, kind: SheetKind, locale: string): string {
  const link = (text: string) => text.replace('{link}', `<a href="/${locale}/${other[kind]}/">`).replace('{/link}', '</a>')
  return T[kind].article.map((s) => `<h2>${s.h}</h2>${s.p.map((p) => (Array.isArray(p) ? `<ul>${p.map((x) => `<li>${link(x)}</li>`).join('')}</ul>` : `<p>${link(p)}</p>`)).join('')}`).join('')
    + `<p class="ws-fonts">${T.fonts}</p>`
}
export const faqItems = (T: WorksheetText, kind: SheetKind) => T[kind].faq
