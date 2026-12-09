// Localized hero intro (the paragraph under a tool's H1) and meta description for non-English
// tool pages. Written 2026-12-09 per tool and language (LLM draft, then a second-model review
// against the English source), replacing the one-line template from toolLocales.ts.
// One JSON file per locale, so English pages and the main bundle don't carry them: the client
// loads the active locale before its first render (main.tsx) and on language switches (App.tsx);
// scripts/generate-pages.mjs registers every locale before writing the static HTML.
// A tool or locale without an entry falls back to localizedDescription / metaDescription.
import type { Locale } from "./i18n.ts";

export type LocalizedIntro = { intro: string; meta: string };
type IntroTable = Record<string, LocalizedIntro>;

const tables: Partial<Record<Locale, IntroTable>> = {};
const loaders: Partial<Record<Locale, () => Promise<{ default: IntroTable }>>> = {
  zh: () => import("./localizedIntro.zh.json"),
  es: () => import("./localizedIntro.es.json"),
  hi: () => import("./localizedIntro.hi.json"),
  ar: () => import("./localizedIntro.ar.json"),
  ja: () => import("./localizedIntro.ja.json"),
  id: () => import("./localizedIntro.id.json"),
};

export const introLocales = Object.keys(loaders) as Locale[];

export function registerIntros(locale: Locale, table: IntroTable) {
  tables[locale] = table;
}

export function introsLoaded(locale: Locale) {
  return !loaders[locale] || Boolean(tables[locale]);
}

export async function loadIntros(locale: Locale) {
  if (introsLoaded(locale)) return;
  registerIntros(locale, (await loaders[locale]!()).default);
}

export function localizedIntro(slug: string, locale: Locale): LocalizedIntro | undefined {
  return tables[locale]?.[slug];
}
