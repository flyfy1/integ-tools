import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { copy, type Locale } from "./i18n";
import { translateField, translateResultValue } from "./toolLocales";
import { getCalculator, type CalculatorDefinition, type CalculatorValues, type ChartSpec, type Fmt, type SplitSpec, type TableSpec, type Tone } from "./calculators";
import "./calculatorForm.css";

const intlTag: Record<Locale, string> = { en: "en-US", zh: "zh-CN", es: "es-ES", hi: "en-IN", ar: "ar-u-nu-latn", ja: "ja-JP", id: "id-ID" };
const currencies = ["", "USD", "CNY", "HKD", "SGD", "EUR", "GBP", "JPY", "INR", "IDR", "AUD", "CAD", "AED"];
const defaultCurrency: Record<Locale, string> = { en: "USD", zh: "CNY", es: "EUR", hi: "INR", ar: "", ja: "JPY", id: "IDR" };
const CURRENCY_KEY = "integ-tools.currency";
const noDecimals = new Set(["JPY", "IDR"]);
const finite = (n: number) => Number.isFinite(n) ? n : 0;

function storedCurrency() { try { return localStorage.getItem(CURRENCY_KEY); } catch { return null; } }
function makeFmt(locale: Locale, currency: string): Fmt & { compact: (n: number) => string } {
  const tag = intlTag[locale], num = new Intl.NumberFormat(tag, { maximumFractionDigits: 2 });
  // Cents matter on a monthly payment, not on a 6-figure total.
  const cur = currency ? new Intl.NumberFormat(tag, { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: noDecimals.has(currency) ? 0 : 2 }) : num;
  const curBig = currency ? new Intl.NumberFormat(tag, { style: "currency", currency, maximumFractionDigits: 0 }) : new Intl.NumberFormat(tag, { maximumFractionDigits: 0 });
  const compact = new Intl.NumberFormat(tag, { notation: "compact", maximumFractionDigits: 1, ...(currency ? { style: "currency", currency } : {}) });
  return { money: n => (Math.abs(finite(n)) >= 10000 ? curBig : cur).format(finite(n)), num: n => num.format(finite(n)), pct: n => `${num.format(finite(n))}%`, compact: n => compact.format(finite(n)).replace(/[‎‏؜]/g, "") };
}
function readQuery(definition: CalculatorDefinition) {
  const out: Record<string, string> = {};
  try { const q = new URLSearchParams(location.search); for (const f of definition.fields) { const raw = q.get(f.key); if (raw !== null && raw.trim() !== "" && Number.isFinite(Number(raw))) out[f.key] = raw; } return { values: out, currency: q.get("cur") }; } catch { return { values: out, currency: null }; }
}

export function Calculator({ kind, locale }: { kind: string; locale: Locale }) {
  const definition = getCalculator(kind);
  if (!definition) return <section className="workbench"><p>Calculator unavailable.</p></section>;
  return <CalculatorForm key={kind} definition={definition} locale={locale} />;
}

function CalculatorForm({ definition, locale }: { definition: CalculatorDefinition; locale: Locale }) {
  const t = copy[locale], tr = (label: string) => translateField(label, locale), lang = locale === "zh" ? "zh" : "en";
  const defaults = useMemo(() => Object.fromEntries(definition.fields.map(f => [f.key, String(f.defaultValue)])), [definition]);
  const [initial] = useState(() => readQuery(definition));
  const [raw, setRaw] = useState<Record<string, string>>(() => ({ ...defaults, ...initial.values }));
  const hasMoney = definition.fields.some(f => f.money);
  const [currency, setCurrencyState] = useState(() => { const c = initial.currency ?? storedCurrency() ?? defaultCurrency[locale]; return currencies.includes(c) ? c : ""; });
  const [copied, setCopied] = useState(false);
  const fmt = useMemo(() => makeFmt(locale, hasMoney ? currency : ""), [locale, currency, hasMoney]);
  const values: CalculatorValues = useMemo(() => Object.fromEntries(definition.fields.map(f => { const n = Number(raw[f.key]); return [f.key, raw[f.key]?.trim() === "" || !Number.isFinite(n) ? 0 : n]; })), [definition, raw]);
  const results = useMemo(() => definition.calculate(values, fmt), [definition, values, fmt]);
  const headline = useMemo(() => definition.headline?.(values, fmt, lang), [definition, values, fmt, lang]);
  const chart = useMemo(() => definition.chart?.(values), [definition, values]);
  const table = useMemo(() => definition.table?.(values), [definition, values]);
  const split = useMemo(() => definition.split?.(values), [definition, values]);
  const setCurrency = (c: string) => { setCurrencyState(c); try { localStorage.setItem(CURRENCY_KEY, c); } catch { /* private mode */ } };
  const share = () => {
    const q = new URLSearchParams();
    for (const f of definition.fields) if (raw[f.key] !== defaults[f.key] && raw[f.key]?.trim() !== "") q.set(f.key, raw[f.key]);
    if (hasMoney && currency) q.set("cur", currency);
    const url = `${location.origin}${location.pathname}${q.toString() ? `?${q}` : ""}`;
    history.replaceState(history.state, "", url);
    navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }, () => undefined);
  };
  const reset = () => { setRaw(defaults); history.replaceState(history.state, "", location.pathname); };
  const input = (f: CalculatorDefinition["fields"][number]) => {
    const n = Number(raw[f.key]), bad = raw[f.key] !== "" && (!Number.isFinite(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max));
    const hint = bad ? [f.min !== undefined && `≥ ${f.min}`, f.max !== undefined && `≤ ${f.max}`].filter(Boolean).join(" · ") : f.money && Number.isFinite(n) && Math.abs(n) >= 1000 ? fmt.money(n) + (locale === "zh" && Math.abs(n) >= 10000 ? ` · ${fmt.num(n / 10000)} 万` : "") : "";
    return <label key={f.key}>{tr(f.label)}<input type="number" inputMode="decimal" min={f.min} max={f.max} step={f.step ?? "any"} value={raw[f.key] ?? ""} aria-invalid={bad || undefined} onChange={event => setRaw(prev => ({ ...prev, [f.key]: event.target.value }))} /><small className={bad ? "calc-hint calc-hint-bad" : "calc-hint"}>{hint}</small></label>;
  };
  const main = definition.fields.filter(f => !f.advanced), advanced = definition.fields.filter(f => f.advanced);
  return <section className="workbench calculator">
    <div className="work-head"><b>{t.calculations}</b><span>{t.note}</span></div>
    {(hasMoney || definition.presets) && <div className="calc-bar">
      {definition.presets && <div className="calc-presets" role="group" aria-label={tr("Common rates")}><span>{tr("Common rates")}</span>{definition.presets.map(p => <button type="button" key={p.label} aria-pressed={Object.entries(p.values).every(([k, v]) => Number(raw[k]) === v)} onClick={() => setRaw(prev => ({ ...prev, ...Object.fromEntries(Object.entries(p.values).map(([k, v]) => [k, String(v)])) }))}>{p.label}</button>)}</div>}
      {hasMoney && <label className="calc-currency">{tr("Currency")}<select value={currency} onChange={e => setCurrency(e.target.value)}>{currencies.map(c => <option key={c} value={c}>{c || tr("No symbol")}</option>)}</select></label>}
    </div>}
    <div className="form-grid">{main.map(input)}</div>
    {advanced.length > 0 && <details className="calc-advanced"><summary>{tr("More assumptions")} ({advanced.length})</summary><div className="form-grid">{advanced.map(input)}</div></details>}
    <div className="result"><p className="eyebrow">{t.result}</p>{headline && <p className="calc-headline" aria-live="polite" lang={lang} dir={locale === lang ? undefined : "ltr"}>{headline}</p>}{results.map(item => <div key={item.key}><span>{tr(item.label)}</span><strong>{translateResultValue(item.value, locale)}</strong></div>)}</div>
    {(split || chart || table) && <div className="calc-extras">
      {split && <SplitBar spec={split} fmt={fmt} tr={tr} />}
      {chart && <LineChart spec={chart} fmt={fmt} tr={tr} />}
      {table && <DataTable spec={table} fmt={fmt} tr={tr} download={t.download} />}
    </div>}
    <div className="calc-tools"><button type="button" onClick={share}>{copied ? t.copied : t.share}</button><button type="button" onClick={reset}>{t.reset}</button></div>
  </section>;
}

const toneVar: Record<Tone, string> = { accent: "var(--il-accent)", text: "var(--il-text)", muted: "var(--il-muted)", danger: "var(--il-danger, #c0392b)" };

function SplitBar({ spec, fmt, tr }: { spec: SplitSpec; fmt: Fmt; tr: (s: string) => string }) {
  const parts = spec.parts.filter(p => p.value > 0), total = parts.reduce((s, p) => s + p.value, 0);
  if (!total) return null;
  return <figure className="calc-split"><figcaption>{tr("Breakdown")}</figcaption>
    <div className="calc-split-bar">{parts.map((p, i) => <span key={p.label} style={{ width: `${p.value / total * 100}%`, background: toneVar[p.tone], opacity: p.tone === "muted" && i % 2 ? .55 : 1 }} title={`${tr(p.label)} ${fmt.money(p.value)}`} />)}</div>
    <ul>{parts.map((p, i) => <li key={p.label}><i style={{ background: toneVar[p.tone], opacity: p.tone === "muted" && i % 2 ? .55 : 1 }} />{tr(p.label)} <b>{fmt.money(p.value)}</b> <small>{fmt.pct(p.value / total * 100)}</small></li>)}</ul>
  </figure>;
}

function niceTicks(min: number, max: number, count = 4) {
  if (min === max) { max = min + 1; }
  const raw = (max - min) / count, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) ?? raw;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v / step) * step);
  return ticks;
}

function LineChart({ spec, fmt, tr }: { spec: ChartSpec; fmt: Fmt & { compact: (n: number) => string }; tr: (s: string) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  // Draw at the container's real width so labels stay 11px on phones and desktops alike.
  const box = useRef<HTMLElement>(null), [W, setW] = useState(640);
  useEffect(() => {
    if (typeof ResizeObserver === "undefined" || !box.current) return;
    const ro = new ResizeObserver(entries => { const w = Math.round(entries[0].contentRect.width); if (w > 0) setW(w); });
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const n = spec.x.length;
  if (n < 2) return null;
  const H = Math.round(Math.min(280, Math.max(190, W * .38))), L = 60, R = 14, T = 12, B = 28;
  const all = spec.series.flatMap(s => s.values).filter(Number.isFinite), ticks = niceTicks(Math.min(0, ...all), Math.max(0, ...all));
  const y0 = ticks[0], y1 = ticks[ticks.length - 1], x0 = spec.x[0], x1 = spec.x[n - 1];
  const px = (x: number) => L + (x - x0) / (x1 - x0 || 1) * (W - L - R), py = (y: number) => T + (1 - (y - y0) / (y1 - y0 || 1)) * (H - T - B);
  const focus = spec.focus === undefined ? n - 1 : spec.x.reduce((best, x, i) => Math.abs(x - spec.focus!) < Math.abs(spec.x[best] - spec.focus!) ? i : best, 0);
  const idx = hover ?? focus, xFmt = (x: number) => spec.xPercent ? `${x > 0 ? "+" : ""}${x}%` : fmt.num(x);
  const xTicks = niceTicks(x0, x1, W < 480 ? 4 : 6).filter(x => x >= x0 && x <= x1);
  const move = (event: PointerEvent<SVGSVGElement>) => { const box = event.currentTarget.getBoundingClientRect(), x = (event.clientX - box.left) / box.width * W, rel = (x - L) / (W - L - R); setHover(Math.max(0, Math.min(n - 1, Math.round(rel * (n - 1))))); };
  return <figure className="calc-chart" ref={box}>
    <figcaption><b>{tr(spec.xLabel)} {xFmt(spec.x[idx])}</b>{spec.series.map(s => <span key={s.label}><i style={{ background: toneVar[s.tone] }} className={s.dashed ? "dashed" : ""} />{tr(s.label)} <b>{fmt.money(s.values[idx])}</b></span>)}</figcaption>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={spec.series.map(s => tr(s.label)).join(" / ")} onPointerMove={move} onPointerLeave={() => setHover(null)}>
      {ticks.map(v => <g key={v}><line x1={L} x2={W - R} y1={py(v)} y2={py(v)} className={v === 0 && (spec.zero || y0 < 0) ? "zero" : "grid"} /><text x={L - 8} y={py(v) + 4} textAnchor="end">{fmt.compact(v)}</text></g>)}
      {xTicks.map(x => <text key={x} x={px(x)} y={H - 8} textAnchor={x === x0 ? "start" : x === x1 ? "end" : "middle"}>{xFmt(x)}</text>)}
      {spec.series.map(s => <polyline key={s.label} fill="none" stroke={toneVar[s.tone]} strokeWidth={2.2} strokeDasharray={s.dashed ? "6 5" : undefined} strokeLinejoin="round" points={s.values.map((v, i) => `${px(spec.x[i]).toFixed(1)},${py(finite(v)).toFixed(1)}`).join(" ")} />)}
      <line x1={px(spec.x[idx])} x2={px(spec.x[idx])} y1={T} y2={H - B} className="cursor" />
      {spec.series.map(s => <circle key={s.label} cx={px(spec.x[idx])} cy={py(finite(s.values[idx]))} r={4} fill={toneVar[s.tone]} />)}
    </svg>
  </figure>;
}

function DataTable({ spec, fmt, tr, download }: { spec: TableSpec; fmt: Fmt; tr: (s: string) => string; download: string }) {
  const save = () => {
    const lines = [spec.columns.map(c => `"${tr(c.label).replace(/"/g, '""')}"`).join(","), ...spec.rows.map(r => r.map(v => Math.round(v * 100) / 100).join(","))];
    const url = URL.createObjectURL(new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" })), a = document.createElement("a");
    a.href = url; a.download = spec.file; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <details className="calc-table"><summary>{tr("Year-by-year table")} ({spec.rows.length})</summary>
    <div className="calc-table-scroll"><table><thead><tr>{spec.columns.map(c => <th key={c.label}>{tr(c.label)}</th>)}</tr></thead><tbody>{spec.rows.map(r => <tr key={r[0]}>{r.map((v, i) => <td key={i}>{spec.columns[i].money ? fmt.money(v) : fmt.num(v)}</td>)}</tr>)}</tbody></table></div>
    <button type="button" onClick={save}>{download} CSV</button>
  </details>;
}
