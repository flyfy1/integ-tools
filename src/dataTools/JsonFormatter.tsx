// JSON formatter: editable text on one side, a collapsible tree on the other (tabs on
// phones). Live validation with the exact error location, file open/drop, download,
// JSONPath copy and search. Numbers and strings are kept verbatim from the source.
import { useEffect, useMemo, useRef, useState } from "react";
import { copy, type Locale } from "../i18n";
import { toolUse } from "../analytics";
import { describeSize, formatJsonDoc, jsonPath, lineColumn, openToDepth, parseJsonDoc, searchDoc, setOpenAll, JsonSyntaxError, type JsonDoc, type JsonNode } from "./jsonModel";
import { JsonTree } from "./JsonTree";
import { dataLabels, fmt } from "./labels";
import { CopyButton, DownloadButton, DropZone, OpenFileButton, copyText, revealInTextarea, runShortcut, useFlash } from "./kit";
import "./dataTools.css";

const LIVE_LIMIT = 1_000_000; // characters; above this, parse only when asked
type Parsed = { source: string; doc: JsonDoc | null; error: JsonSyntaxError | null };
/** Parses source; when the structure is unchanged, the previous open/closed state carries over. */
const parse = (source: string, previous?: JsonDoc | null): Parsed => {
  try {
    const doc = parseJsonDoc(source);
    if (previous && previous.nodes.length === doc.nodes.length) doc.nodes.forEach((n, i) => { n.open = previous.nodes[i].open; });
    else openToDepth(doc, doc.nodes.length > 2000 ? 1 : 3);
    return { source, doc, error: null };
  } catch (e) { if (e instanceof JsonSyntaxError) return { source, doc: null, error: e }; throw e; }
};

export function JsonFormatter({ locale, example }: { locale: Locale; example: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const [text, setText] = useState(example);
  const [parsed, setParsed] = useState<Parsed>(() => parse(example));
  const [indent, setIndent] = useState("2");
  const [view, setView] = useState<"text" | "tree">("text");
  const [query, setQuery] = useState("");
  const [version, setVersion] = useState(0);
  const [picked, setActive] = useState<JsonNode | null>(null);
  const [flash, setFlash] = useFlash();
  const area = useRef<HTMLTextAreaElement>(null);
  const large = text.length > LIVE_LIMIT;
  const { doc, error } = parsed;
  const active = picked && doc && doc.nodes[picked.id] === picked ? picked : null;
  const bytes = useMemo(() => new Blob([parsed.source]).size, [parsed.source]);

  // Live validation for normal-sized input.
  useEffect(() => {
    if (text.length > LIVE_LIMIT) return;
    const id = setTimeout(() => setParsed(prev => prev.source === text ? prev : parse(text, prev.doc)), text.length > 200_000 ? 600 : 200);
    return () => clearTimeout(id);
  }, [text]);

  const filter = useMemo(() => doc && query.trim() ? searchDoc(doc, query.trim()) : null, [doc, query]);

  // The tree and status follow the text live; these buttons rewrite the text itself.
  const reformat = (how: "format" | "minify") => {
    toolUse();
    const p = text === parsed.source ? parsed : parse(text, doc);
    if (!p.doc) { setParsed(p); return; }
    const out = formatJsonDoc(p.doc, how === "minify" ? 0 : indent === "tab" ? "\t" : Number(indent));
    setText(out); setParsed(parse(out, p.doc));
  };
  // Ctrl/⌘+Enter (and the button shown for very large input) parses now.
  const parseNow = () => { toolUse(); if (text !== parsed.source) { setParsed(parse(text, doc)); setView("tree"); } };
  const loadText = (value: string) => { setText(value); setQuery(""); if (value.length > LIVE_LIMIT) setParsed(parse(value)); };
  const pick = async (node: JsonNode) => { const path = jsonPath(node); setFlash(await copyText(path) ? fmt(L.pathCopied, { path }) : L.copyFailed); };
  const toggle = (node: JsonNode, open = !node.open) => { node.open = open; setVersion(v => v + 1); };
  const bulk = (fn: () => void) => { if (!doc) return; fn(); setVersion(v => v + 1); };
  const subtreeText = (node: JsonNode) => { if (!doc) return ""; const slice = doc.text.slice(node.start, node.end); return node.children ? formatJsonDoc(parseJsonDoc(slice), 2) : node.type === "string" ? JSON.parse(slice) as string : slice; };

  const status = error ? <span className="dt-status is-bad">✕ {L.invalid} · {fmt(L.errLine, { line: error.line, column: error.column })}</span>
    : doc ? <span className="dt-status is-ok">✓ {L.valid} · {describeSize(bytes)} · {fmt(L.nodes, { n: doc.nodes.length.toLocaleString() })} · {fmt(L.depth, { n: doc.maxDepth + 1 })}</span> : null;

  return <section className="workbench dt dt-json" onKeyDown={runShortcut(parseNow)}>
    <div className="work-head"><b>{t.local}</b><span>● {t.noUpload}</span></div>
    <div className="dt-toolbar">
      <button type="button" className="dt-btn" disabled={!doc && !large} onClick={() => reformat("format")}>{L.format}</button>
      <select aria-label={L.indent} value={indent} onChange={e => setIndent(e.target.value)}>
        <option value="2">{L.spaces2}</option><option value="4">{L.spaces4}</option><option value="tab">{L.tab}</option>
      </select>
      <button type="button" className="dt-btn" disabled={!doc && !large} onClick={() => reformat("minify")}>{L.minify}</button>
      <OpenFileButton locale={locale} accept=".json,application/json,.txt,.geojson,.map" onText={loadText} />
      <DownloadButton locale={locale} getText={() => text} filename="data.json" mime="application/json" disabled={!text} />
      {status}
    </div>
    <div className="dt-tabs" role="tablist">
      {(["text", "tree"] as const).map(v => <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? "is-active" : ""} onClick={() => setView(v)}>{v === "text" ? L.text : L.tree}</button>)}
    </div>
    <div className="dt-split" data-view={view}>
      <DropZone locale={locale} className="dt-pane dt-pane-text" onText={loadText}>
        <label>{t.input}<textarea ref={area} value={text} dir="ltr" spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off" onChange={e => setText(e.target.value)} /></label>
      </DropZone>
      <div className="dt-pane dt-pane-tree">
        <div className="dt-tree-bar">
          <input type="search" value={query} placeholder={L.search} aria-label={L.search} onChange={e => { setQuery(e.target.value); setVersion(v => v + 1); }} disabled={!doc} />
          <button type="button" className="dt-btn" disabled={!doc} onClick={() => bulk(() => doc && setOpenAll(doc, true))}>{L.expandAll}</button>
          <button type="button" className="dt-btn" disabled={!doc} onClick={() => bulk(() => doc && setOpenAll(doc, false))}>{L.collapseAll}</button>
          <select aria-label={L.level} disabled={!doc} value="" onChange={e => bulk(() => doc && openToDepth(doc, Number(e.target.value)))}>
            <option value="" disabled>{L.level}</option>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{L.level} {n}</option>)}
          </select>
        </div>
        {filter && <p className="dt-hint">{filter.matches.length ? fmt(filter.truncated ? L.truncatedMatches : L.matches, { n: filter.matches.length.toLocaleString() }) : L.noMatches}</p>}
        <div className="dt-tree-wrap" data-output>
          {large && text !== parsed.source ? <p className="dt-hint dt-large">{L.large} <button type="button" className="dt-btn" onClick={parseNow}>{L.parseNow}</button></p> : null}
          {error ? <ErrorPanel error={error} text={parsed.source} locale={locale} onJump={() => { setView("text"); revealInTextarea(area.current, error.offset); }} />
            : doc ? <JsonTree doc={doc} version={version} filter={filter} query={query.trim()} locale={locale} active={active} setActive={setActive} onToggle={toggle} onPick={pick} />
            : <p className="dt-hint">{L.emptyTree}</p>}
        </div>
        <div className="dt-tree-foot" aria-live="polite">
          {flash ? <span>{flash}</span> : active ? <><code dir="ltr">{jsonPath(active)}</code><CopyButton locale={locale} className="dt-btn" label={L.copyValue} getText={() => subtreeText(active)} /></> : <span>{L.clickToCopy}</span>}
        </div>
      </div>
    </div>
    <div className="dt-actions-row">
      <CopyButton locale={locale} label={t.copy} getText={() => text} disabled={!text} />
      <div className="actions"><button type="button" onClick={() => { loadText(example); setParsed(parse(example)); }}>{t.reset}</button></div>
    </div>
  </section>;
}

export function ErrorPanel({ error, text, locale, onJump }: { error: JsonSyntaxError; text: string; locale: Locale; onJump: () => void }) {
  const L = dataLabels(locale);
  const { line } = lineColumn(text, error.offset);
  const lineStart = text.lastIndexOf("\n", error.offset - 1) + 1, lineEnd = text.indexOf("\n", error.offset);
  const full = text.slice(lineStart, lineEnd < 0 ? undefined : lineEnd);
  const col = error.offset - lineStart, from = Math.max(0, col - 40);
  const snippet = (from ? "…" : "") + full.slice(from, col + 40).replace(/\t/g, " ");
  const caret = " ".repeat(col - from + (from ? 1 : 0)) + "^";
  const expected = error.expected === "value" ? L.valueWord : error.expected.split(" ").map(x => `“${x}”`).join(" / ");
  return <div className="dt-error" role="alert">
    <strong>{fmt(L.errLine, { line, column: error.column })}</strong>
    <p>{fmt(L.err[error.code] || error.code, { found: error.found, expected })}</p>
    {error.code !== "empty" && <pre dir="ltr">{snippet}{"\n"}<span className="dt-caret-mark">{caret}</span></pre>}
    {error.code !== "empty" && <button type="button" className="dt-btn" onClick={onJump}>{L.jump}</button>}
  </div>;
}
