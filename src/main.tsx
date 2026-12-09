import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";
import "@integ-life/ui/styles.css";
import "./shared-layout.css";
import { startAnalytics } from "./analytics";

import { locales, type Locale } from "./i18n";
import { loadIntros } from "./localizedIntro";

startAnalytics();

// The static HTML already shows this locale's tool intro; load it before the first render so React
// doesn't replace it with the fallback sentence. A failed load still renders (with the fallback).
const firstLocale = location.pathname.split("/")[1] as Locale;
const ready = locales.includes(firstLocale) ? loadIntros(firstLocale).catch(() => undefined) : Promise.resolve();
ready.then(() => createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>));
