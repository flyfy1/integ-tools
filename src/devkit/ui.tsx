import { useEffect, useRef, useState, type ReactNode } from "react";
import { copy, type Locale } from "../i18n";
import { toolUse } from "../analytics";
import "./devkit.css";

/** English/Chinese UI string; other locales fall back to English. */
export const useTr = (locale: Locale) => (en: string, zh: string) => locale === "zh" ? zh : en;

/** Reports one tool_use per page view, on the first real interaction (these tools update live). */
export function useToolUse() {
  const sent = useRef(false);
  return () => { if (!sent.current) { sent.current = true; try { toolUse(); } catch { /* analytics is optional */ } } };
}

export function Shell({ locale, className = "", privacy, children }: { locale: Locale; className?: string; privacy?: string; children: ReactNode }) {
  const t = copy[locale];
  return <section className={`workbench dk ${className}`}>
    <div className="work-head"><b>{t.local}</b><span>● {privacy || t.noUpload}</span></div>
    {children}
  </section>;
}

export function CopyButton({ text, locale, label, className = "" }: { text: string; locale: Locale; label?: string; className?: string }) {
  const t = copy[locale];
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const id = setTimeout(() => setDone(false), 1400); return () => clearTimeout(id); }, [done]);
  const onClick = async () => {
    try { await navigator.clipboard.writeText(text); setDone(true); } catch { /* clipboard blocked: leave the text selectable */ }
  };
  return <button type="button" className={`dk-copy ${done ? "is-done" : ""} ${className}`} disabled={!text} onClick={onClick} aria-live="polite">{done ? `✓ ${t.copied}` : label || t.copy}</button>;
}

/** A small segmented control (radio group). */
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return <div className="dk-seg" role="radiogroup" aria-label={label}>
    {options.map(([v, text]) => <button type="button" key={v} role="radio" aria-checked={value === v} className={value === v ? "active" : ""} onClick={() => onChange(v)}>{text}</button>)}
  </div>;
}

/** The headline result; doubles as the `.result strong` the site's render test looks for. */
export function Summary({ children, tone = "ok", detail }: { children: ReactNode; tone?: "ok" | "warn" | "bad" | "muted"; detail?: ReactNode }) {
  return <div className={`result dk-summary is-${tone}`} aria-live="polite"><strong>{children}</strong>{detail && <span>{detail}</span>}</div>;
}

export type Row = { label: ReactNode; value: string; display?: string; mono?: boolean; hint?: ReactNode; copy?: boolean; highlight?: boolean };
export function Rows({ rows, locale }: { rows: Row[]; locale: Locale }) {
  return <dl className="dk-rows">
    {rows.map((row, i) => <div key={i} className={row.highlight ? "is-highlight" : ""}>
      <dt>{row.label}</dt>
      <dd><span className={row.mono === false ? "" : "dk-mono"}>{row.display ?? row.value}</span>{row.hint && <small>{row.hint}</small>}</dd>
      {row.copy !== false && <CopyButton text={row.value} locale={locale}/>}
    </div>)}
  </dl>;
}

export function ErrorNote({ message }: { message: string }) {
  return <p className="dk-error" role="alert">{message}</p>;
}

/** Reads a dropped or chosen file as bytes. The file stays in this tab. */
export function FileDrop({ onFile, label, hint, accept }: { onFile: (file: File, bytes: Uint8Array) => void; label: string; hint?: string; accept?: string }) {
  const [over, setOver] = useState(false);
  const read = async (file?: File | null) => { if (!file) return; onFile(file, new Uint8Array(await file.arrayBuffer())); };
  return <label className={`dk-drop ${over ? "is-over" : ""}`}
    onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
    onDrop={e => { e.preventDefault(); setOver(false); read(e.dataTransfer.files?.[0]); }}>
    <input type="file" accept={accept} onChange={e => { read(e.target.files?.[0]); e.target.value = ""; }}/>
    <b>{label}</b>{hint && <span>{hint}</span>}
  </label>;
}

export function Field({ label, children, className = "" }: { label: ReactNode; children: ReactNode; className?: string }) {
  return <label className={`dk-field ${className}`}><span className="dk-label">{label}</span>{children}</label>;
}

export function download(name: string, data: BlobPart, type = "application/octet-stream") {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Collapsible JSON viewer (objects/arrays fold; strings, numbers, booleans and null are coloured). */
export function JsonTree({ value, name, depth = 0, annotate }: { value: unknown; name?: string; depth?: number; annotate?: (key: string, value: unknown) => ReactNode }) {
  const key = name !== undefined ? <span className="dk-json-key">{JSON.stringify(name)}: </span> : null;
  if (value && typeof value === "object") {
    const entries = Array.isArray(value) ? value.map((v, i) => [String(i), v] as const) : Object.entries(value as Record<string, unknown>);
    const [open, close] = Array.isArray(value) ? ["[", "]"] : ["{", "}"];
    if (!entries.length) return <div className="dk-json-line">{key}<span>{open}{close}</span></div>;
    return <details className="dk-json-node" open={depth < 3}>
      <summary>{key}<span>{open}</span><span className="dk-json-count">{entries.length} {Array.isArray(value) ? "items" : "keys"} {close}</span></summary>
      <div className="dk-json-children">{entries.map(([k, v]) => <JsonTree key={k} name={Array.isArray(value) ? undefined : k} value={v} depth={depth + 1} annotate={annotate}/>)}</div>
      <span className="dk-json-close">{close}</span>
    </details>;
  }
  const kind = value === null ? "null" : typeof value;
  return <div className="dk-json-line">{key}<span className={`dk-json-${kind}`}>{JSON.stringify(value)}</span>{name !== undefined && annotate?.(name, value)}</div>;
}
