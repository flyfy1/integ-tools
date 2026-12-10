// Small shared pieces for the data & text tools: copy with feedback, open/drop a
// file, download, debounced values and the Ctrl/⌘+Enter shortcut. Browser-only and
// guarded so the jsdom render test can mount every tool.
import { useCallback, useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import type { Locale } from "../i18n";
import { dataLabels } from "./labels";

export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall through to the legacy path */ }
  try {
    const area = document.createElement("textarea");
    area.value = text; area.setAttribute("readonly", ""); area.style.position = "fixed"; area.style.opacity = "0";
    document.body.append(area); area.select();
    const ok = typeof document.execCommand === "function" && document.execCommand("copy");
    area.remove(); return ok;
  } catch { return false; }
}

/** Shows a short-lived message (e.g. "Copied") in an aria-live region. */
export function useFlash(ms = 1800) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const flash = useCallback((text: string) => { setMessage(text); clearTimeout(timer.current); timer.current = setTimeout(() => setMessage(""), ms); }, [ms]);
  return [message, flash] as const;
}

export function CopyButton({ getText, locale, label, className = "copy", disabled }: { getText: () => string; locale: Locale; label: string; className?: string; disabled?: boolean }) {
  const L = dataLabels(locale), [state, setState] = useState<"" | "ok" | "fail">("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return <button type="button" className={`${className} dt-copy${state ? ` is-${state}` : ""}`} disabled={disabled} onClick={async () => {
    const ok = await copyText(getText()); setState(ok ? "ok" : "fail");
    clearTimeout(timer.current); timer.current = setTimeout(() => setState(""), 1600);
  }}>{state === "ok" ? `✓ ${L.copied}` : state === "fail" ? L.copyFailed : label}</button>;
}

export function downloadText(text: string, filename: string, mime = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement("a"); a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DownloadButton({ getText, filename, mime, locale, disabled }: { getText: () => string; filename: string; mime?: string; locale: Locale; disabled?: boolean }) {
  return <button type="button" className="dt-btn" disabled={disabled} onClick={() => downloadText(getText(), filename, mime)}>↓ {dataLabels(locale).download}</button>;
}

const readFile = (file: File) => file.text();

export function OpenFileButton({ onText, accept, locale }: { onText: (text: string, name: string) => void; accept?: string; locale: Locale }) {
  const input = useRef<HTMLInputElement>(null);
  return <><button type="button" className="dt-btn" onClick={() => input.current?.click()}>{dataLabels(locale).openFile}</button>
    <input ref={input} type="file" accept={accept} hidden onChange={async e => { const file = e.target.files?.[0]; if (file) onText(await readFile(file), file.name); e.target.value = ""; }} /></>;
}

/** Wraps an editor so a dropped text file replaces its contents. */
export function DropZone({ onText, locale, children, className = "" }: { onText: (text: string, name: string) => void; locale: Locale; children: ReactNode; className?: string }) {
  const [over, setOver] = useState(false);
  const has = (e: DragEvent) => Array.from(e.dataTransfer?.types || []).includes("Files");
  return <div className={`dt-drop ${className}${over ? " is-over" : ""}`} data-drop-hint={dataLabels(locale).dropHint}
    onDragOver={e => { if (!has(e)) return; e.preventDefault(); setOver(true); }}
    onDragLeave={() => setOver(false)}
    onDrop={async e => { if (!has(e)) return; e.preventDefault(); setOver(false); const file = e.dataTransfer.files[0]; if (file) onText(await readFile(file), file.name); }}>{children}</div>;
}

export function useDebounced<T>(value: T, ms: number): T {
  const [out, setOut] = useState(value);
  useEffect(() => { const id = setTimeout(() => setOut(value), ms); return () => clearTimeout(id); }, [value, ms]);
  return out;
}

/**
 * Recomputes `compute(input)` shortly after the input stops changing; `flush` computes now
 * (the Run button). `compute` must be stable (module-level or memoised).
 */
export function useLive<T>(input: string, compute: (input: string) => T, delay = 150): [T, () => void] {
  const [state, setState] = useState(() => ({ input, value: compute(input) }));
  useEffect(() => {
    const id = setTimeout(() => setState(s => s.input === input ? s : { input, value: compute(input) }), input.length > 200_000 ? delay * 4 : delay);
    return () => clearTimeout(id);
  }, [input, compute, delay]);
  const flush = useCallback(() => setState({ input, value: compute(input) }), [input, compute]);
  return [state.value, flush];
}

/** Ctrl/⌘ + Enter runs the tool. */
export const runShortcut = (run: () => void) => (e: KeyboardEvent) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); run(); } };

/** Selects a character range in a textarea and scrolls it into view. */
export function revealInTextarea(area: HTMLTextAreaElement | null, start: number, end = start + 1) {
  if (!area) return;
  area.focus();
  area.setSelectionRange(start, Math.max(start + 1, end));
  const line = area.value.slice(0, start).split("\n").length - 1;
  const lineHeight = parseFloat(getComputedStyle(area).lineHeight) || 20;
  area.scrollTop = Math.max(0, line * lineHeight - area.clientHeight / 3);
}

/** Persists a small draft in localStorage (skips large values). Returns the stored value or the fallback. */
export function loadDraft(key: string, fallback: string) {
  try { return localStorage.getItem(`integ-tools.${key}`) ?? fallback; } catch { return fallback; }
}
export function saveDraft(key: string, value: string, fallback: string) {
  try {
    const k = `integ-tools.${key}`;
    if (value === fallback || value.length > 100_000) localStorage.removeItem(k); else localStorage.setItem(k, value);
  } catch { /* storage may be unavailable */ }
}
