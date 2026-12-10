// Text diff: a real line diff (Myers) shown side by side or unified, with line
// numbers, word-level highlights, folding of unchanged runs, whitespace/case options,
// swap, and copy/download as a unified patch.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { copy, type Locale } from "../i18n";
import { toolUse } from "../analytics";
import { diffText, foldRows, unifiedDiff, type DiffRow, type Seg, type Side } from "./diffModel";
import { dataLabels, fmt } from "./labels";
import { CopyButton, DownloadButton, DropZone, OpenFileButton, runShortcut } from "./kit";
import "./dataTools.css";

const MAX_ROWS = 3000;
const narrow = () => typeof matchMedia === "function" && matchMedia("(width <= 850px)").matches;

const segs = (side: Side) => side.segs ? side.segs.map((s: Seg, i) => s.changed ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>) : side.text;

export function TextDiff({ locale, exampleA, exampleB }: { locale: Locale; exampleA: string; exampleB: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const [a, setA] = useState(exampleA), [b, setB] = useState(exampleB);
  const [view, setView] = useState<"split" | "unified">(() => narrow() ? "unified" : "split");
  const [ignoreWhitespace, setWs] = useState(false), [ignoreCase, setCase] = useState(false), [fold, setFold] = useState(true);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [input, setInput] = useState({ a: exampleA, b: exampleB });
  const big = a.length + b.length > 400_000;
  // Live diff after a short pause; Run (or Ctrl/⌘+Enter) diffs immediately.
  useEffect(() => { const id = setTimeout(() => setInput({ a, b }), big ? 800 : 150); return () => clearTimeout(id); }, [a, b, big]);
  const result = useMemo(() => diffText(input.a, input.b, { ignoreWhitespace, ignoreCase }), [input, ignoreWhitespace, ignoreCase]);
  const rows = useMemo(() => fold ? foldRows(result.rows) : result.rows, [result, fold]);
  const patch = () => unifiedDiff(result, "original", "changed");
  const run = () => { toolUse(); setInput({ a, b }); };

  const shown: ReactNode[] = [];
  let count = 0;
  const pushRow = (row: DiffRow, key: string) => {
    if (count++ >= MAX_ROWS) return;
    if (row.kind === "fold") {
      if (open.has(row.id)) { row.rows.forEach((r, i) => pushRow(r, `${key}.${i}`)); return; }
      shown.push(<button key={key} type="button" className="dt-diff-fold" onClick={() => setOpen(s => new Set(s).add(row.id))}>↕ {fmt(L.unfold, { n: row.count })}</button>);
      return;
    }
    const { left, right } = row, eq = row.kind === "equal";
    if (view === "split") {
      shown.push(<div key={key} className={`dt-diff-row${eq ? "" : " is-change"}`}>
        <span className="dt-ln">{left?.no ?? ""}</span><span className={`dt-code${!eq && left ? " is-del" : ""}${!left ? " is-empty" : ""}`}>{left ? segs(left) : ""}</span>
        <span className="dt-ln">{right?.no ?? ""}</span><span className={`dt-code${!eq && right ? " is-add" : ""}${!right ? " is-empty" : ""}`}>{right ? segs(right) : ""}</span>
      </div>);
    } else if (row.kind === "equal") {
      shown.push(<div key={key} className="dt-diff-row"><span className="dt-ln">{row.left.no}</span><span className="dt-ln">{row.right.no}</span><span className="dt-code"> {row.left.text}</span></div>);
    } else {
      if (left) shown.push(<div key={key + "-"} className="dt-diff-row is-change"><span className="dt-ln">{left.no}</span><span className="dt-ln" /><span className="dt-code is-del">−{segs(left)}</span></div>);
      if (right) shown.push(<div key={key + "+"} className="dt-diff-row is-change"><span className="dt-ln" /><span className="dt-ln">{right.no}</span><span className="dt-code is-add">+{segs(right)}</span></div>);
    }
  };
  // Unified view: show all removals of a change block before its additions, like a patch.
  if (view === "unified") {
    for (let i = 0; i < rows.length;) {
      if (rows[i].kind !== "change") { pushRow(rows[i], String(i)); i++; continue; }
      const start = i; while (i < rows.length && rows[i].kind === "change") i++;
      const block = rows.slice(start, i) as Extract<DiffRow, { kind: "change" }>[];
      block.forEach((r, k) => r.left && pushRow({ kind: "change", left: r.left }, `${start + k}l`));
      block.forEach((r, k) => r.right && pushRow({ kind: "change", right: r.right }, `${start + k}r`));
    }
  } else rows.forEach((r, i) => pushRow(r, String(i)));

  const editor = (label: string, value: string, set: (v: string) => void) => <DropZone locale={locale} onText={v => set(v)} className="dt-diff-editor">
    <div className="dt-editor-head"><OpenFileButton locale={locale} onText={v => set(v)} /></div>
    <label>{label}<textarea value={value} dir="auto" spellCheck={false} onChange={e => set(e.target.value)} /></label>
  </DropZone>;

  return <section className="workbench dt dt-diff" onKeyDown={runShortcut(run)}>
    <div className="work-head"><b>{t.local}</b><span>● {t.noUpload}</span></div>
    <div className="dt-toolbar">
      <div className="dt-seg" role="group">
        {(["split", "unified"] as const).map(v => <button key={v} type="button" className={`dt-btn${view === v ? " is-on" : ""}`} aria-pressed={view === v} onClick={() => setView(v)}>{v === "split" ? L.split : L.unified}</button>)}
      </div>
      <label className="dt-check"><input type="checkbox" checked={ignoreWhitespace} onChange={e => setWs(e.target.checked)} />{L.ignoreWs}</label>
      <label className="dt-check"><input type="checkbox" checked={ignoreCase} onChange={e => setCase(e.target.checked)} />{L.ignoreCase}</label>
      <label className="dt-check"><input type="checkbox" checked={fold} onChange={e => setFold(e.target.checked)} />{L.onlyChanges}</label>
      <button type="button" className="dt-btn" onClick={() => { setA(b); setB(a); }}>{L.swap}</button>
    </div>
    <div className="editors">{editor(L.original, a, setA)}{editor(L.changed, b, setB)}</div>
    <div className="dt-diff-summary" aria-live="polite">
      {result.identical ? <span className="dt-status is-ok">✓ {L.identical}</span> : <><span className="dt-add-count">+ {fmt(L.added, { n: result.added })}</span><span className="dt-del-count">− {fmt(L.removed, { n: result.removed })}</span></>}
      {result.approximate && <span className="dt-hint">{L.approx}</span>}
    </div>
    {!result.identical && <div className={`dt-out dt-diff-out is-${view}`} dir="ltr" data-output>{shown}{count > MAX_ROWS && <p className="dt-hint">{fmt(L.moreRows, { n: MAX_ROWS })}</p>}</div>}
    {result.identical && <div hidden data-output>{L.identical}</div>}
    <div className="dt-actions-row">
      <CopyButton locale={locale} label={t.copy} getText={patch} disabled={result.identical} />
      <div className="actions"><DownloadButton locale={locale} getText={patch} filename="changes.diff" mime="text/x-diff" disabled={result.identical} />
        <button type="button" onClick={() => { setA(exampleA); setB(exampleB); setOpen(new Set()); }}>{t.reset}</button></div>
    </div>
  </section>;
}
