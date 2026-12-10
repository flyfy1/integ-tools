// Text tools: XML and SQL formatters, line sorter, case converter, word counter,
// placeholder text, slugs, HTML entities, Unicode escapes, PII redactor and token
// estimator. All results update as you type; Run (Ctrl/⌘+Enter) applies immediately.
import { useMemo, useRef, useState, type ReactNode } from "react";
import { copy, optionLabel, type Locale } from "../i18n";
import { toolUse } from "../analytics";
import { estimateTokens } from "../engines/developer";
import { dataLabels, fmt } from "./labels";
import { CopyButton, DownloadButton, revealInTextarea, useDebounced } from "./kit";
import { Actions, InputPane, Shell } from "./JsonFamily";
import {
  CASES, CONTEXT_WINDOWS, PII_KINDS, applyRedaction, caseLabel, convertCase, decodeEntities, encodeEntities, escapeFormatLabel, escapeFormats, findPii,
  minifyXml, placeholderText, prettySql, prettyXml, processLines, slugify, textStats, topWords, unicodeEscape, unicodeUnescape,
  type EscapeFormat, type PiiKind, type SortMode,
} from "./textTools";
import "./dataTools.css";

/** Live text: results follow the input after a short pause; run() applies the current text immediately. */
function useLiveText(example: string, delay = 120) {
  const [text, setText] = useState(example);
  const live = useDebounced(text, text.length > 200_000 ? 500 : delay);
  const [forced, setForced] = useState<string | null>(null);
  const src = forced === text ? text : live;
  const run = () => { toolUse(); setForced(text); };
  return { text, setText, src, run };
}

const Output = ({ title, value, wrapOff, dir = "ltr" }: { title: string; value: string; wrapOff?: boolean; dir?: "ltr" | "auto" }) =>
  <div className="dt-output-pane"><p className="dt-label">{title}</p><textarea readOnly value={value} dir={dir} wrap={wrapOff ? "off" : undefined} aria-label={title} /></div>;

const Check = ({ checked, set, children }: { checked: boolean; set: (v: boolean) => void; children: ReactNode }) =>
  <label className="dt-check"><input type="checkbox" checked={checked} onChange={e => set(e.target.checked)} />{children}</label>;

/* ---------- XML ---------- */
type XmlError = { message: string; line: number; column: number; offset: number } | null;
function domXmlError(xml: string): XmlError {
  if (typeof DOMParser === "undefined") return null;
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  const err = doc.getElementsByTagName("parsererror")[0];
  if (!err) return null;
  const text = err.textContent || "";
  const m = text.match(/line (?:number )?(\d+)[^\d]+column (\d+)/i) || text.match(/Line Number (\d+), Column (\d+)/i);
  const line = m ? Number(m[1]) : 1, column = m ? Number(m[2]) : 1;
  let offset = 0; for (let l = 1; l < line; l++) { const n = xml.indexOf("\n", offset); if (n < 0) break; offset = n + 1; }
  const message = (text.match(/error on line \d+ at column \d+:\s*([^\n]+)/i)?.[1] || text.split("\n").find(s => s.trim() && !/^(This page|Below is|XML Parsing Error|Location)/i.test(s)) || text).trim();
  return { message, line, column, offset: offset + column - 1 };
}
export function XmlFormatter({ locale, example }: { locale: Locale; example: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const { text, setText, src, run } = useLiveText(example);
  const [mode, setMode] = useState<"format" | "minify">("format");
  const [indent, setIndent] = useState("2");
  const area = useRef<HTMLTextAreaElement>(null);
  const result = useMemo(() => {
    const dom = domXmlError(src);
    try {
      const out = mode === "minify" ? minifyXml(src) : prettyXml(src, indent === "tab" ? "\t" : " ".repeat(Number(indent)));
      return { out, error: dom };
    } catch (e) {
      if (dom) return { out: "", error: dom };
      return { out: "", error: { message: (e as Error).message, line: 0, column: 0, offset: -1 } };
    }
  }, [src, mode, indent]);
  const err = result.error;
  return <Shell locale={locale} className="dt-conv" run={run}
    toolbar={<>
      <select aria-label={optionLabel[locale]} value={mode} onChange={e => setMode(e.target.value as "format" | "minify")}><option value="format">{L.format}</option><option value="minify">{L.minify}</option></select>
      {mode === "format" && <select aria-label={L.indent} value={indent} onChange={e => setIndent(e.target.value)}><option value="2">{L.spaces2}</option><option value="4">{L.spaces4}</option><option value="tab">{L.tab}</option></select>}
      {err ? <span className="dt-status is-bad">✕ {L.xmlError}{err.line ? ` · ${fmt(L.errLine, { line: err.line, column: err.column })}` : ""}</span> : <span className="dt-status is-ok">✓ XML</span>}
    </>}
    actions={<><Actions locale={locale} run={run} reset={() => setText(example)} extra={<DownloadButton locale={locale} disabled={!result.out} getText={() => result.out} filename="document.xml" mime="application/xml" />} />
      <CopyButton locale={locale} label={t.copy} getText={() => result.out} disabled={!result.out} /></>}>
    <div className="editors">
      <InputPane locale={locale} value={text} onChange={setText} area={area} accept=".xml,.svg,.xsd,.xsl,.rss,.atom,.plist,text/xml,application/xml,.txt" />
      {err && !result.out ? <div className="dt-output-pane"><p className="dt-label">{t.output}</p><div className="dt-error" role="alert">
        {err.line > 0 && <strong>{fmt(L.errLine, { line: err.line, column: err.column })}</strong>}<p>{err.message}</p>
        {err.offset >= 0 && <button type="button" className="dt-btn" onClick={() => revealInTextarea(area.current, err.offset)}>{L.jump}</button>}
      </div></div> : <Output title={`${t.output} · XML`} value={result.out} wrapOff />}
    </div>
  </Shell>;
}

/* ---------- SQL ---------- */
export function SqlFormatter({ locale, example }: { locale: Locale; example: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const { text, setText, src, run } = useLiveText(example);
  const [keywordCase, setCase] = useState<"upper" | "lower" | "keep">("upper");
  const [indent, setIndent] = useState("2");
  const out = useMemo(() => { try { return prettySql(src, { keywordCase, indent: " ".repeat(Number(indent)) }); } catch { return ""; } }, [src, keywordCase, indent]);
  return <Shell locale={locale} className="dt-conv" run={run}
    toolbar={<>
      <select aria-label={L.keywordCase} value={keywordCase} onChange={e => setCase(e.target.value as "upper" | "lower" | "keep")}><option value="upper">{L.kwUpper}</option><option value="lower">{L.kwLower}</option><option value="keep">{L.kwKeep}</option></select>
      <select aria-label={L.indent} value={indent} onChange={e => setIndent(e.target.value)}><option value="2">{L.spaces2}</option><option value="4">{L.spaces4}</option></select>
    </>}
    actions={<><Actions locale={locale} run={run} reset={() => setText(example)} extra={<DownloadButton locale={locale} disabled={!out} getText={() => out + "\n"} filename="query.sql" mime="application/sql" />} />
      <CopyButton locale={locale} label={t.copy} getText={() => out} disabled={!out} /></>}>
    <div className="editors">
      <InputPane locale={locale} value={text} onChange={setText} accept=".sql,.txt" />
      <Output title={`${t.output} · SQL`} value={out} wrapOff />
    </div>
  </Shell>;
}

/* ---------- Sort & dedupe ---------- */
export function SortLines({ locale, example }: { locale: Locale; example: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const { text, setText, src, run } = useLiveText(example);
  const [sort, setSort] = useState<SortMode>("asc");
  const [dedupe, setDedupe] = useState(true), [ignoreCase, setIgnoreCase] = useState(false), [trim, setTrim] = useState(true), [removeEmpty, setRemoveEmpty] = useState(true);
  const r = useMemo(() => processLines(src, { sort, dedupe, ignoreCase, trim, removeEmpty, locale: locale === "zh" ? "zh-u-co-pinyin" : locale }), [src, sort, dedupe, ignoreCase, trim, removeEmpty, locale]);
  const out = r.lines.join("\n");
  const sorts: [SortMode, string][] = [["asc", L.sortAsc], ["desc", L.sortDesc], ["natural", L.sortNatural], ["length", L.sortLength], ["none", L.sortNone], ["reverse", L.sortReverse]];
  return <Shell locale={locale} className="dt-conv" run={run}
    toolbar={<>
      <select aria-label={L.sortMode} value={sort} onChange={e => setSort(e.target.value as SortMode)}>{sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <Check checked={dedupe} set={setDedupe}>{L.dedupe}</Check><Check checked={ignoreCase} set={setIgnoreCase}>{L.ignoreCase}</Check>
      <Check checked={trim} set={setTrim}>{L.trimLines}</Check><Check checked={removeEmpty} set={setRemoveEmpty}>{L.removeEmpty}</Check>
    </>}
    actions={<><Actions locale={locale} run={run} reset={() => setText(example)} extra={<DownloadButton locale={locale} disabled={!out} getText={() => out + "\n"} filename="lines.txt" />} />
      <CopyButton locale={locale} label={t.copy} getText={() => out} disabled={!out} /></>}>
    <p className="dt-summary"><strong>{fmt(L.lineStats, { input: r.input, output: r.lines.length })}</strong>{r.removedDuplicates > 0 && <span>{fmt(L.dupStats, { n: r.removedDuplicates })}</span>}{r.removedEmpty > 0 && <span>{fmt(L.emptyStats, { n: r.removedEmpty })}</span>}</p>
    <div className="editors">
      <InputPane locale={locale} value={text} onChange={setText} dir="auto" code={false} />
      <Output title={t.output} value={out} dir="auto" />
    </div>
    {r.duplicates.length > 0 && <><p className="dt-label dt-results-title">{L.duplicatesTitle}</p><ul className="dt-keys">{r.duplicates.slice(0, 30).map(([line, n]) => <li key={line}><code>{line || "␣"}</code> ×{n}</li>)}</ul></>}
  </Shell>;
}

/* ---------- Case converter ---------- */
export function CaseConverter({ locale, example }: { locale: Locale; example: string }) {
  const L = dataLabels(locale);
  const { text, setText, src, run } = useLiveText(example);
  const [perLine, setPerLine] = useState(false);
  const rows = useMemo(() => CASES.map(c => [c, perLine ? src.split("\n").map(l => convertCase(l, c)).join("\n") : convertCase(src.replace(/\s*\n\s*/g, " "), c)] as const), [src, perLine]);
  return <Shell locale={locale} className="dt-conv dt-case" run={run}
    toolbar={<Check checked={perLine} set={setPerLine}>{L.perLine}</Check>}
    actions={<Actions locale={locale} run={run} reset={() => setText(example)} />}>
    <InputPane locale={locale} value={text} onChange={setText} dir="auto" code={false} />
    <ul className="dt-case-list" data-output>{rows.map(([c, v]) => <li key={c}><span className="dt-case-name">{caseLabel[c]}</span><code dir="auto">{v}</code><CopyButton locale={locale} className="dt-btn" label={copy[locale].copy} getText={() => v} disabled={!v} /></li>)}</ul>
  </Shell>;
}

/* ---------- Word counter ---------- */
const duration = (minutes: number, L: ReturnType<typeof dataLabels>) => minutes < 1 ? fmt(L.seconds, { n: Math.max(minutes > 0 ? 1 : 0, Math.round(minutes * 60)) }) : fmt(L.minutes, { n: Math.round(minutes * 10) / 10 });
export function WordCounter({ locale, example }: { locale: Locale; example: string }) {
  const L = dataLabels(locale);
  const { text, setText, src, run } = useLiveText(example, 60);
  const s = useMemo(() => textStats(src), [src]);
  const top = useMemo(() => src.length < 500_000 ? topWords(src, 12) : [], [src]);
  const cards: [string, string | number, boolean?][] = [[L.statWords, s.words, true], [L.statChars, s.chars, true], [L.statCharsNoSpaces, s.charsNoSpaces], [L.statCjk, s.cjk], [L.statLatin, s.latinWords], [L.statSentences, s.sentences], [L.statParagraphs, s.paragraphs], [L.statLines, s.lines], [L.statReading, duration(s.readingMinutes, L)], [L.statSpeaking, duration(s.speakingMinutes, L)], [L.statBytes, s.bytes]];
  return <Shell locale={locale} className="dt-conv dt-words" run={run} actions={<Actions locale={locale} run={run} reset={() => setText(example)} />}>
    <div className="dt-words-grid">
      <InputPane locale={locale} value={text} onChange={setText} dir="auto" code={false} accept=".txt,.md,text/plain" />
      <div><div className="dt-stats" data-output aria-live="polite">{cards.map(([label, value, big]) => <div key={label} className={big ? "is-big" : ""}><strong>{typeof value === "number" ? value.toLocaleString() : value}</strong><span>{label}</span></div>)}</div>
        <p className="dt-hint">{L.wordsNote}</p></div>
    </div>
    {top.length > 0 && <><p className="dt-label dt-results-title">{L.topWords}</p><ul className="dt-keys">{top.map(([w, n]) => <li key={w}><code>{w}</code> ×{n}</li>)}</ul></>}
  </Shell>;
}

/* ---------- Lorem ipsum ---------- */
export function LoremIpsum({ locale, example, exampleWords }: { locale: Locale; example: string; exampleWords: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const [count, setCount] = useState(example), [wpp, setWpp] = useState(exampleWords);
  const [unit, setUnit] = useState<"paragraphs" | "sentences" | "words">("paragraphs");
  const [language, setLanguage] = useState<"latin" | "zh">("latin");
  const [startClassic, setStart] = useState(true), [wrap, setWrap] = useState(false);
  const [seed, setSeed] = useState(42);
  const out = useMemo(() => {
    const parts = placeholderText(Number(count) || 1, unit, { language, startClassic, seed, wordsPerParagraph: Math.max(5, Math.min(500, Number(wpp) || 48)) });
    return wrap ? parts.map(p => `<p>${p}</p>`).join("\n") : parts.join("\n\n");
  }, [count, wpp, unit, language, startClassic, seed, wrap]);
  const run = () => { toolUse(); setSeed(s => s + 1); };
  return <Shell locale={locale} className="dt-conv dt-lorem" run={run}
    toolbar={<>
      <label className="dt-inline-field">{L.count}<input type="number" min={1} max={unit === "words" ? 5000 : 100} value={count} data-main-input onChange={e => setCount(e.target.value)} /></label>
      <select aria-label={L.count} value={unit} onChange={e => setUnit(e.target.value as typeof unit)}><option value="paragraphs">{L.unitParagraphs}</option><option value="sentences">{L.unitSentences}</option><option value="words">{L.unitWords}</option></select>
      {unit === "paragraphs" && <label className="dt-inline-field">{L.wordsPerParagraph}<input type="number" min={5} max={500} value={wpp} onChange={e => setWpp(e.target.value)} /></label>}
      <select aria-label={L.language} value={language} onChange={e => setLanguage(e.target.value as "latin" | "zh")}><option value="latin">{L.latin}</option><option value="zh">{L.chinese}</option></select>
      {language === "latin" && <Check checked={startClassic} set={setStart}>{L.startClassic}</Check>}
      <Check checked={wrap} set={setWrap}>{L.wrapP}</Check>
    </>}
    actions={<><Actions locale={locale} run={run} reset={() => { setCount(example); setWpp(exampleWords); setSeed(42); }} extra={<button type="button" className="dt-btn" onClick={run}>{L.regenerate}</button>} />
      <CopyButton locale={locale} label={t.copy} getText={() => out} /></>}>
    <Output title={t.output} value={out} dir="auto" />
  </Shell>;
}

/* ---------- Slug ---------- */
export function SlugGenerator({ locale, example }: { locale: Locale; example: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const { text, setText, src, run } = useLiveText(example, 60);
  const [separator, setSeparator] = useState("-"), [lowercase, setLower] = useState(true), [asciiOnly, setAscii] = useState(false), [maxLength, setMax] = useState("");
  const out = useMemo(() => src.split("\n").map(l => l.trim() ? slugify(l, { separator, lowercase, asciiOnly, maxLength: Number(maxLength) || undefined }) : "").join("\n").replace(/\n+$/, ""), [src, separator, lowercase, asciiOnly, maxLength]);
  return <Shell locale={locale} className="dt-conv dt-slug" run={run}
    toolbar={<>
      <select aria-label={L.separator} value={separator} onChange={e => setSeparator(e.target.value)}><option value="-">{L.separator}: -</option><option value="_">{L.separator}: _</option><option value=".">{L.separator}: .</option></select>
      <Check checked={lowercase} set={setLower}>{L.lowercase}</Check><Check checked={asciiOnly} set={setAscii}>{L.asciiOnly}</Check>
      <label className="dt-inline-field">{L.maxLength}<input type="number" min={0} max={200} value={maxLength} placeholder="∞" onChange={e => setMax(e.target.value)} /></label>
    </>}
    actions={<><Actions locale={locale} run={run} reset={() => setText(example)} /><CopyButton locale={locale} label={t.copy} getText={() => out} disabled={!out} /></>}>
    <p className="dt-hint">{L.onePerLine}</p>
    <div className="editors">
      <InputPane locale={locale} value={text} onChange={setText} dir="auto" code={false} />
      <Output title={t.output} value={out} />
    </div>
  </Shell>;
}

/* ---------- HTML entities & Unicode escapes ---------- */
function browserEntity(name: string): string | null {
  if (typeof document === "undefined") return null;
  const el = document.createElement("textarea"); el.innerHTML = `&${name};`;
  return el.value === `&${name};` ? null : el.value;
}
function EncodeDecode({ locale, example, className, encode, decode, options, swapLabel }: { locale: Locale; example: string; className: string; encode: (s: string) => string; decode: (s: string) => string; options?: ReactNode; swapLabel?: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const { text, setText, src, run } = useLiveText(example, 60);
  const [mode, setMode] = useState<"encode" | "decode">("encode");
  const out = useMemo(() => { try { return mode === "encode" ? encode(src) : decode(src); } catch (e) { return `⚠ ${(e as Error).message}`; } }, [src, mode, encode, decode]);
  return <Shell locale={locale} className={`dt-conv ${className}`} run={run}
    toolbar={<>
      <div className="dt-seg" role="group" aria-label={optionLabel[locale]}>{(["encode", "decode"] as const).map(m => <button key={m} type="button" className={`dt-btn${mode === m ? " is-on" : ""}`} aria-pressed={mode === m} onClick={() => setMode(m)}>{m === "encode" ? L.encode : L.decode}</button>)}</div>
      {mode === "encode" && options}
      <button type="button" className="dt-btn" onClick={() => { setText(out); setMode(m => m === "encode" ? "decode" : "encode"); }}>{swapLabel ?? L.swap}</button>
    </>}
    actions={<><Actions locale={locale} run={run} reset={() => { setText(example); setMode("encode"); }} /><CopyButton locale={locale} label={t.copy} getText={() => out} disabled={!out} /></>}>
    <div className="editors">
      <InputPane locale={locale} value={text} onChange={setText} dir="auto" />
      <Output title={t.output} value={out} dir="auto" />
    </div>
  </Shell>;
}
export function HtmlEntities({ locale, example }: { locale: Locale; example: string }) {
  const L = dataLabels(locale);
  const [level, setLevel] = useState<"minimal" | "nonascii" | "all">("minimal");
  const encode = useMemo(() => (s: string) => encodeEntities(s, level), [level]);
  return <EncodeDecode locale={locale} example={example} className="dt-entities" encode={encode} decode={s => decodeEntities(s, browserEntity)}
    options={<select aria-label={L.encode} value={level} onChange={e => setLevel(e.target.value as typeof level)}><option value="minimal">{L.encodeMinimal}</option><option value="nonascii">{L.encodeNonAscii}</option><option value="all">{L.encodeAll}</option></select>} />;
}
export function UnicodeEscape({ locale, example }: { locale: Locale; example: string }) {
  const L = dataLabels(locale);
  const [format, setFormat] = useState<EscapeFormat>("es6");
  const [all, setAll] = useState(false);
  const encode = useMemo(() => (s: string) => unicodeEscape(s, format, all), [format, all]);
  return <EncodeDecode locale={locale} example={example} className="dt-unicode" encode={encode} decode={unicodeUnescape}
    options={<><select aria-label={L.escapeFormat} value={format} onChange={e => setFormat(e.target.value as EscapeFormat)}>{escapeFormats.map(f => <option key={f} value={f}>{escapeFormatLabel[f]}</option>)}</select><Check checked={all} set={setAll}>{L.escapeAscii}</Check></>} />;
}

/* ---------- PII redactor ---------- */
export function PiiRedactor({ locale, example }: { locale: Locale; example: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const { text, setText, src, run } = useLiveText(example);
  const [kinds, setKinds] = useState<PiiKind[]>(PII_KINDS);
  const [style, setStyle] = useState<"redacted" | "numbered">("redacted");
  const spans = useMemo(() => findPii(src, PII_KINDS), [src]);
  const active = useMemo(() => spans.filter(s => kinds.includes(s.kind)), [spans, kinds]);
  const result = useMemo(() => applyRedaction(src, active, style), [src, active, style]);
  const counts = PII_KINDS.map(k => [k, spans.filter(s => s.kind === k).length] as const);
  const pieces: ReactNode[] = []; let at = 0;
  for (const s of active) { if (s.start > at) pieces.push(src.slice(at, s.start)); pieces.push(<mark key={s.start} className={`dt-pii dt-pii-${s.kind}`} title={L.kinds[s.kind]}>{s.text}</mark>); at = s.end; }
  pieces.push(src.slice(at));
  return <Shell locale={locale} className="dt-conv dt-pii-tool" run={run}
    toolbar={<>
      {counts.map(([k, n]) => <label key={k} className="dt-check"><input type="checkbox" checked={kinds.includes(k)} onChange={e => setKinds(cur => e.target.checked ? [...cur, k] : cur.filter(x => x !== k))} /><span className={`dt-swatch dt-pii-${k}`} />{L.kinds[k]}{n > 0 && <b> {n}</b>}</label>)}
      <select aria-label={L.placeholder} value={style} onChange={e => setStyle(e.target.value as typeof style)}><option value="redacted">{L.placeholder}: {L.plRedacted}</option><option value="numbered">{L.plNumbered}</option></select>
    </>}
    actions={<><Actions locale={locale} run={run} reset={() => setText(example)} /><CopyButton locale={locale} label={t.copy} getText={() => result.text} disabled={!result.text} /></>}>
    <div className="editors">
      <InputPane locale={locale} value={text} onChange={setText} dir="auto" code={false} />
      <div className="dt-output-pane"><p className="dt-label">{L.redacted}</p><textarea readOnly data-output value={result.text} dir="auto" aria-label={L.redacted} /></div>
    </div>
    <p className="dt-label dt-results-title">{L.found}: {active.length}</p>
    <div className="dt-out dt-pii-preview" dir="auto">{active.length ? pieces : <span className="dt-hint">{L.nothingFound}</span>}</div>
    {style === "numbered" && result.mapping.length > 0 && <><p className="dt-label dt-results-title">{L.mapping}</p>
      <div className="dt-out dt-table-wrap"><table className="dt-table"><tbody>{result.mapping.map(([p, v]) => <tr key={p}><td><code>{p}</code></td><td><code>{v}</code></td></tr>)}</tbody></table></div></>}
  </Shell>;
}

/* ---------- Token estimator ---------- */
export function TokenEstimator({ locale, example }: { locale: Locale; example: string }) {
  const L = dataLabels(locale);
  const { text, setText, src, run } = useLiveText(example, 60);
  const est = useMemo(() => estimateTokens(src), [src]);
  const s = useMemo(() => textStats(src), [src]);
  return <Shell locale={locale} className="dt-conv dt-tokens" run={run} actions={<Actions locale={locale} run={run} reset={() => setText(example)} />}>
    <InputPane locale={locale} value={text} onChange={setText} dir="auto" code={false} accept=".txt,.md,.json,.jsonl,text/plain" />
    <div className="dt-stats" data-output>
      <div className="is-big"><strong>≈ {est.tokens.toLocaleString()}</strong><span>{L.tokens}</span></div>
      <div><strong>{s.chars.toLocaleString()}</strong><span>{L.statChars}</span></div>
      <div><strong>{s.words.toLocaleString()}</strong><span>{L.statWords}</span></div>
      <div><strong>{s.cjk.toLocaleString()}</strong><span>{L.statCjk}</span></div>
    </div>
    <p className="dt-label dt-results-title">{L.contextUse}</p>
    <ul className="dt-bars">{CONTEXT_WINDOWS.map(([name, size]) => { const pct = est.tokens / size * 100; return <li key={name}><span>{name}</span><span className="dt-bar"><i style={{ width: `${Math.min(100, pct)}%` }} className={pct > 100 ? "is-over" : pct > 75 ? "is-high" : ""} /></span><b>{pct < 0.1 && pct > 0 ? "<0.1" : pct.toFixed(pct < 10 ? 1 : 0)}%</b></li>; })}</ul>
    <p className="dt-hint">{L.estimateNote}</p>
  </Shell>;
}
