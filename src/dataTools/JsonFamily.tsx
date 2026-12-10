// JSON → CSV / YAML / TypeScript, JSONL validator and JSONPath tester. All share live
// conversion, exact JSON error locations, file open/drop and download.
import { useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { copy, type Locale } from "../i18n";
import { toolUse } from "../analytics";
import { JsonSyntaxError, jsonPath, parseJsonDoc, openToDepth, type JsonDoc, type JsonNode } from "./jsonModel";
import { csvText, inferTypeScript, inspectJsonLines, parsePlain, queryJsonPath, toCsvTable, toYaml, type Plain } from "./jsonConvert";
import { ErrorPanel } from "./JsonFormatter";
import { JsonTree } from "./JsonTree";
import { dataLabels, fmt, jsonErrorText } from "./labels";
import { CopyButton, DownloadButton, DropZone, OpenFileButton, copyText, revealInTextarea, runShortcut, useFlash, useLive } from "./kit";
import "./dataTools.css";

type ParsedPlain = { plain: Plain; error: null } | { plain: null; error: JsonSyntaxError };
const parseInput = (text: string): ParsedPlain => {
  try { return { plain: parsePlain(text), error: null }; }
  catch (e) { if (e instanceof JsonSyntaxError) return { plain: null, error: e }; throw e; }
};

export function Shell({ locale, className, run, toolbar, children, actions }: { locale: Locale; className: string; run: () => void; toolbar?: ReactNode; children: ReactNode; actions: ReactNode }) {
  const t = copy[locale];
  return <section className={`workbench dt ${className}`} onKeyDown={runShortcut(run)}>
    <div className="work-head"><b>{t.local}</b><span>● {t.noUpload}</span></div>
    {toolbar && <div className="dt-toolbar">{toolbar}</div>}
    {children}
    <div className="dt-actions-row">{actions}</div>
  </section>;
}

export function InputPane({ locale, value, onChange, area, label, accept = ".json,application/json,.txt", dir = "ltr", code = true }: { locale: Locale; value: string; onChange: (v: string) => void; area?: RefObject<HTMLTextAreaElement | null>; label?: string; accept?: string; dir?: "ltr" | "auto"; code?: boolean }) {
  const t = copy[locale];
  return <DropZone locale={locale} onText={onChange} className="dt-input-pane">
    <div className="dt-editor-head"><OpenFileButton locale={locale} accept={accept} onText={onChange} /></div>
    <label>{label ?? t.input}<textarea ref={area} data-main-input value={value} dir={dir} spellCheck={!code} autoCapitalize="off" autoCorrect="off" onChange={e => onChange(e.target.value)} /></label>
  </DropZone>;
}

function OutputPane({ locale, title, error, text, area, value, wrapOff }: { locale: Locale; title: string; error: JsonSyntaxError | null; text: string; area: RefObject<HTMLTextAreaElement | null>; value: string; wrapOff?: boolean }) {
  return <div className="dt-output-pane">
    <p className="dt-label">{title}</p>
    {error ? <ErrorPanel error={error} text={text} locale={locale} onJump={() => revealInTextarea(area.current, error.offset)} />
      : <textarea readOnly value={value} dir="ltr" wrap={wrapOff ? "off" : undefined} aria-label={title} />}
  </div>;
}

/** Results update live (no Run button, like the devkit tools); Reset restores the example. `run` stays for Ctrl/⌘+Enter. */
export const Actions = ({ locale, reset, extra }: { locale: Locale; run?: () => void; reset: () => void; extra?: ReactNode }) => {
  const t = copy[locale];
  return <div className="actions">{extra}<button type="button" onClick={reset}>{t.reset}</button></div>;
};

/* ---------- JSON → CSV ---------- */
const PREVIEW_ROWS = 50;
export function JsonToCsv({ locale, example }: { locale: Locale; example: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const [text, setText] = useState(example);
  const [delimiter, setDelimiter] = useState(",");
  const [flatten, setFlatten] = useState(true);
  const [bom, setBom] = useState(true);
  const [quoteAll, setQuoteAll] = useState(true);
  const area = useRef<HTMLTextAreaElement>(null);
  const [parsed, flush] = useLive(text, parseInput);
  const table = useMemo(() => parsed.error ? null : toCsvTable(parsed.plain, { flatten }), [parsed, flatten]);
  const out = useMemo(() => table ? csvText(table, delimiter, quoteAll) : "", [table, delimiter, quoteAll]);
  const run = () => { toolUse(); flush(); };
  return <Shell locale={locale} className="dt-conv" run={run}
    toolbar={<>
      <select aria-label={L.delimiter} value={delimiter} onChange={e => setDelimiter(e.target.value)}><option value=",">{L.comma}</option><option value=";">{L.semicolon}</option><option value={"\t"}>{L.tabChar}</option></select>
      <label className="dt-check"><input type="checkbox" checked={quoteAll} onChange={e => setQuoteAll(e.target.checked)} />{L.quoteAll}</label>
      <label className="dt-check"><input type="checkbox" checked={flatten} onChange={e => setFlatten(e.target.checked)} />{L.flatten}</label>
      <label className="dt-check"><input type="checkbox" checked={bom} onChange={e => setBom(e.target.checked)} />{L.bom}</label>
    </>}
    actions={<><Actions locale={locale} run={run} reset={() => setText(example)} extra={<DownloadButton locale={locale} disabled={!out} getText={() => (bom ? "﻿" : "") + out} filename={delimiter === "\t" ? "data.tsv" : "data.csv"} mime={delimiter === "\t" ? "text/tab-separated-values" : "text/csv"} />} />
      <CopyButton locale={locale} label={t.copy} getText={() => out} disabled={!out} /></>}>
    <div className="editors">
      <InputPane locale={locale} value={text} onChange={setText} area={area} />
      <OutputPane locale={locale} title={`${t.output} · CSV`} error={parsed.error} text={text} area={area} value={out} wrapOff />
    </div>
    {table && table.headers.length > 0 && <>
      <p className="dt-hint">{fmt(L.tableInfo, { rows: table.rows.length, cols: table.headers.length, source: table.source })}{table.rows.length > PREVIEW_ROWS ? ` · ${fmt(L.previewRows, { n: PREVIEW_ROWS })}` : ""}</p>
      <div className="dt-out dt-table-wrap" dir="ltr"><table className="dt-table"><thead><tr>{table.headers.map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{table.rows.slice(0, PREVIEW_ROWS).map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table></div>
    </>}
  </Shell>;
}

/* ---------- JSON → YAML ---------- */
export function JsonToYaml({ locale, example }: { locale: Locale; example: string }) {
  const t = copy[locale];
  const [text, setText] = useState(example);
  const area = useRef<HTMLTextAreaElement>(null);
  const [parsed, flush] = useLive(text, parseInput);
  const out = useMemo(() => parsed.error ? "" : toYaml(parsed.plain) + "\n", [parsed]);
  const run = () => { toolUse(); flush(); };
  return <Shell locale={locale} className="dt-conv" run={run}
    actions={<><Actions locale={locale} run={run} reset={() => setText(example)} extra={<DownloadButton locale={locale} disabled={!out} getText={() => out} filename="data.yaml" mime="application/yaml" />} />
      <CopyButton locale={locale} label={t.copy} getText={() => out} disabled={!out} /></>}>
    <div className="editors">
      <InputPane locale={locale} value={text} onChange={setText} area={area} />
      <OutputPane locale={locale} title={`${t.output} · YAML`} error={parsed.error} text={text} area={area} value={out} />
    </div>
  </Shell>;
}

/* ---------- JSON → TypeScript ---------- */
export function JsonToTypeScript({ locale, example, exampleName }: { locale: Locale; example: string; exampleName: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const [text, setText] = useState(example);
  const [name, setName] = useState(exampleName);
  const [style, setStyle] = useState<"type" | "interface">("type");
  const area = useRef<HTMLTextAreaElement>(null);
  const [parsed, flush] = useLive(text, parseInput);
  const validName = /^[A-Za-z_$][\w$]*$/.test(name || "Root");
  const out = useMemo(() => parsed.error || !validName ? "" : inferTypeScript(parsed.plain, name || "Root", { style }), [parsed, name, style, validName]);
  const run = () => { toolUse(); flush(); };
  return <Shell locale={locale} className="dt-conv" run={run}
    toolbar={<>
      <label className="dt-inline-field">{L.rootName}<input value={name} dir="ltr" spellCheck={false} onChange={e => setName(e.target.value)} aria-invalid={!validName} /></label>
      <select aria-label={L.declStyle} value={style} onChange={e => setStyle(e.target.value as "type" | "interface")}><option value="type">type</option><option value="interface">interface</option></select>
    </>}
    actions={<><Actions locale={locale} run={run} reset={() => { setText(example); setName(exampleName); }} extra={<DownloadButton locale={locale} disabled={!out} getText={() => out} filename="types.ts" mime="text/typescript" />} />
      <CopyButton locale={locale} label={t.copy} getText={() => out} disabled={!out} /></>}>
    {!validName && <p className="dt-error-line" role="alert">{L.badName}</p>}
    <div className="editors">
      <InputPane locale={locale} value={text} onChange={setText} area={area} />
      <OutputPane locale={locale} title={`${t.output} · TypeScript`} error={parsed.error} text={text} area={area} value={out} wrapOff />
    </div>
  </Shell>;
}

/* ---------- JSONL validator ---------- */
const lineOffset = (text: string, line: number) => { let at = 0; for (let i = 1; i < line; i++) { const n = text.indexOf("\n", at); if (n < 0) return text.length; at = n + 1; } return at; };
export function JsonlValidator({ locale, example }: { locale: Locale; example: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const [text, setText] = useState(example);
  const area = useRef<HTMLTextAreaElement>(null);
  const [report, flush] = useLive(text, inspectJsonLines);
  const run = () => { toolUse(); flush(); };
  const issues = report.lines.filter(l => l.status === "error");
  const srcLines = () => text.replace(/\r\n?/g, "\n").split("\n");
  const validText = () => { const src = srcLines(); return report.lines.filter(l => l.status === "ok").map(l => src[l.line - 1]).join("\n") + "\n"; };
  const asArray = () => { const src = srcLines(); return "[\n" + report.lines.filter(l => l.status === "ok").map(l => "  " + src[l.line - 1].trim()).join(",\n") + "\n]"; };
  const missing = report.keyCounts.some(([, n]) => n < report.valid) ? report.lines.filter(l => l.status === "ok" && l.keys && l.keys.length < report.keyCounts.length).length : 0;
  return <Shell locale={locale} className="dt-conv dt-jsonl" run={run}
    actions={<><Actions locale={locale} run={run} reset={() => setText(example)} extra={<>
      <DownloadButton locale={locale} disabled={!report.valid} getText={validText} filename="valid.jsonl" mime="application/jsonl" />
      <CopyButton locale={locale} className="dt-btn" label={L.copyArray} getText={asArray} disabled={!report.valid} />
    </>} /></>}>
    <div className="editors">
      <InputPane locale={locale} value={text} onChange={setText} area={area} accept=".jsonl,.ndjson,.json,.txt" />
      <div>
        <p className="dt-label">{t.output}</p>
        <div className="dt-out dt-jsonl-out" data-output>
          <p className="dt-jsonl-summary"><span className="dt-pill is-ok">✓ {fmt(L.validLines, { n: report.valid })}</span>{report.invalid > 0 && <span className="dt-pill is-bad">✕ {fmt(L.invalidLines, { n: report.invalid })}</span>}{report.blank > 0 && <span className="dt-pill">{fmt(L.blankLines, { n: report.blank })}</span>}</p>
          {!issues.length && report.valid > 0 && <p className="dt-hint">{L.allValid}</p>}
          {issues.length > 0 && <ul className="dt-issues">{issues.slice(0, 300).map(l => <li key={l.line}>
            <button type="button" onClick={() => revealInTextarea(area.current, lineOffset(text, l.line) + (l.error!.column - 1))}>{fmt(L.lineCol, { line: l.line, column: l.error!.column })}</button>
            <span>{jsonErrorText(L, l.error!)}</span></li>)}</ul>}
          {report.keyCounts.length > 0 && <><p className="dt-label">{L.keyFreq}</p>
            <ul className="dt-keys">{report.keyCounts.slice(0, 40).map(([k, n]) => <li key={k} className={n < report.valid ? "is-partial" : ""}><code>{k}</code> {n}/{report.valid}</li>)}</ul>
            {missing > 0 && <p className="dt-hint">{fmt(L.inconsistent, { n: missing })}</p>}</>}
        </div>
      </div>
    </div>
  </Shell>;
}

/* ---------- JSONPath tester ---------- */
type ParsedDoc = { doc: JsonDoc; value: unknown; error: null } | { doc: null; value: null; error: JsonSyntaxError };
const parseDocInput = (text: string): ParsedDoc => {
  try { const doc = parseJsonDoc(text); openToDepth(doc, doc.nodes.length > 2000 ? 2 : 4); return { doc, value: JSON.parse(text), error: null }; }
  catch (e) { if (e instanceof JsonSyntaxError) return { doc: null, value: null, error: e }; throw e; }
};
const TRY = ["$..name", "$.users[*].email", "$.users[?(@.age >= 30)].name", "$.users[-1:]", "$..tags[0]"];
export function JsonPathTester({ locale, example, examplePath }: { locale: Locale; example: string; examplePath: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const [text, setText] = useState(example);
  const [path, setPath] = useState(examplePath);
  const [picked, setActive] = useState<JsonNode | null>(null);
  const [version, setVersion] = useState(0);
  const [flash, setFlash] = useFlash();
  const area = useRef<HTMLTextAreaElement>(null);
  const [parsed, flush] = useLive(text, parseDocInput);
  const { doc } = parsed;
  const active = picked && doc && doc.nodes[picked.id] === picked ? picked : null;
  const query = useMemo(() => {
    if (parsed.error) return { hits: [], error: "" };
    try { return { hits: queryJsonPath(parsed.value, path || "$"), error: "" }; } catch (e) { return { hits: [], error: (e as Error).message }; }
  }, [parsed, path]);
  const byPath = useMemo(() => doc && doc.nodes.length <= 200_000 ? new Map(doc.nodes.map(n => [jsonPath(n), n])) : null, [doc]);
  const highlight = useMemo(() => {
    const set = new Set<JsonNode>();
    if (!byPath) return set;
    for (const h of query.hits.slice(0, 5000)) { const n = byPath.get(h.path); if (n) { set.add(n); for (let p = n.parent; p; p = p.parent) p.open = true; } }
    return set;
  }, [byPath, query]);
  const values = () => JSON.stringify(query.hits.map(h => h.value), null, 2);
  const run = () => { toolUse(); flush(); };
  return <Shell locale={locale} className="dt-jsonpath" run={run}
    actions={<><Actions locale={locale} run={run} reset={() => { setText(example); setPath(examplePath); }} />
      <CopyButton locale={locale} label={t.copy} getText={values} disabled={!query.hits.length} /></>}>
    <label className="dt-field">{L.path}
      <span className={`dt-regex-input${query.error ? " is-bad" : ""}`} dir="ltr"><input value={path} spellCheck={false} autoCapitalize="off" autoCorrect="off" onChange={e => setPath(e.target.value)} /></span>
    </label>
    <p className="dt-try">{L.tryLabel} {TRY.map(p => <button key={p} type="button" className="dt-chip" onClick={() => setPath(p)}><code>{p}</code></button>)}</p>
    {query.error && <p className="dt-error-line" role="alert">{query.error}</p>}
    <div className="dt-split dt-split-always">
      <InputPane locale={locale} value={text} onChange={setText} area={area} />
      <div className="dt-pane dt-pane-tree">
        <p className="dt-hint dt-tree-title">{flash || L.treeHint}</p>
        <div className="dt-tree-wrap">
          {parsed.error ? <ErrorPanel error={parsed.error} text={text} locale={locale} onJump={() => revealInTextarea(area.current, parsed.error!.offset)} />
            : <JsonTree doc={parsed.doc} version={version} filter={null} query="" locale={locale} active={active} setActive={setActive} highlight={highlight}
              onToggle={(n, open = !n.open) => { n.open = open; setVersion(v => v + 1); }}
              onPick={async n => { const p = jsonPath(n); setPath(p); setFlash(await copyText(p) ? fmt(L.pathCopied, { path: p }) : p); }} />}
        </div>
      </div>
    </div>
    <p className="dt-label dt-results-title">{fmt(L.results, { n: query.hits.length })}</p>
    <div className="dt-out dt-table-wrap" data-output dir="ltr">
      {query.hits.length ? <table className="dt-table"><tbody>{query.hits.slice(0, 500).map((h, i) => <tr key={i}><td><code>{h.path}</code></td><td><code>{JSON.stringify(h.value)?.slice(0, 300)}</code></td></tr>)}</tbody></table>
        : <p className="dt-hint" style={{ padding: "0 12px" }}>{parsed.error ? "—" : L.noResults}</p>}
    </div>
  </Shell>;
}
