import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";
import "@integ-life/ui/styles.css";
import "./shared-layout.css";
import { startAnalytics } from "./analytics";

import { locales, type Locale } from "./i18n";
import { loadIntros } from "./localizedIntro";
import { loadVram, VRAM_SLUG } from "./llmVram/lazy";

startAnalytics();

// The static HTML already shows this locale's tool intro; load it before the first render so React
// doesn't replace it with the fallback sentence. A failed load still renders (with the fallback).
const [, first, firstSlug] = location.pathname.split("/"), firstLocale = first as Locale;
const known = locales.includes(firstLocale);
// The VRAM calculator is a lazy chunk; on its own page it is loaded first for the same reason.
const ready = Promise.all([known && loadIntros(firstLocale).catch(() => undefined), known && firstSlug === VRAM_SLUG && loadVram(firstLocale).catch(() => undefined)]);
ready.then(() => createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>));
