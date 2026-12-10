// Regex tester: live match highlighting in the test text, flag toggles with
// explanations, a match/group table, replace preview, and a 1-second guard against
// catastrophic backtracking (matching runs in a throwaway Worker).
import { useCallback, useEffect, useRef, useState } from "react";
import { copy, type Locale } from "../i18n";
import { toolUse } from "../analytics";
import { highlightPieces, regexLiteral, runRegex, type RegexJob, type RegexRun } from "./regexModel";
import { dataLabels, fmt } from "./labels";
import { CopyButton, DropZone, runShortcut } from "./kit";
import "./dataTools.css";

const FLAGS = ["g", "i", "m", "s", "u", "y"];
const SHOW_ROWS = 200;
type State = { run: RegexRun | null; timedOut: boolean };

function makeWorker(): Worker | null {
  if (typeof Worker === "undefined" || typeof URL.createObjectURL !== "function") return null;
  try {
    const src = `const runRegex = ${runRegex.toString()};\nonmessage = e => postMessage(runRegex(e.data));`;
    return new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
  } catch { return null; }
}

function useRegexRunner(initial: RegexJob) {
  const worker = useRef<Worker | null>(null), timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined), busy = useRef(false), seq = useRef(0);
  const [state, setState] = useState<State>(() => ({ run: runRegex(initial), timedOut: false }));
  const exec = useCallback((job: RegexJob) => {
    const id = ++seq.current;
    if (busy.current) { worker.current?.terminate(); worker.current = null; }
    if (!worker.current) worker.current = makeWorker();
    const w = worker.current;
    if (!w) { setState({ run: runRegex(job), timedOut: false }); return; }
    clearTimeout(timer.current); busy.current = true;
    w.onmessage = e => { if (id !== seq.current) return; busy.current = false; clearTimeout(timer.current); setState({ run: e.data as RegexRun, timedOut: false }); };
    w.postMessage(job);
    timer.current = setTimeout(() => { if (id !== seq.current) return; w.terminate(); worker.current = null; busy.current = false; setState({ run: null, timedOut: true }); }, 1000);
  }, []);
  useEffect(() => () => { worker.current?.terminate(); clearTimeout(timer.current); }, []);
  return [state, exec] as const;
}

export function RegexTester({ locale, examplePattern, exampleText }: { locale: Locale; examplePattern: string; exampleText: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const [pattern, setPattern] = useState(examplePattern);
  const [flags, setFlags] = useState("g");
  const [text, setText] = useState(exampleText);
  const [replace, setReplace] = useState("");
  const [showAll, setShowAll] = useState(false);
  const job = { pattern, flags, text, replace: replace ? replace : null };
  const [{ run: result, timedOut }, exec] = useRegexRunner(job);
  useEffect(() => {
    const id = setTimeout(() => exec({ pattern, flags, text, replace: replace ? replace : null }), text.length > 100_000 ? 300 : 80);
    return () => clearTimeout(id);
  }, [pattern, flags, text, replace, exec]);
  const run = () => { toolUse(); exec(job); };
  const toggle = (f: string) => setFlags(cur => FLAGS.filter(x => x === f ? !cur.includes(f) : cur.includes(x)).join(""));

  const ok = result && result.ok ? result : null;
  const matches = ok?.matches ?? [];
  const pieces = ok ? highlightPieces(text, matches) : [{ text, match: -1 }];
  const groupCount = Math.max(0, ...matches.map(m => m.groups.length));
  const names = Object.keys(matches.find(m => m.named)?.named ?? {});
  const error = timedOut ? L.timeout : result && !result.ok ? result.error : "";

  return <section className="workbench dt dt-regex" onKeyDown={runShortcut(run)}>
    <div className="work-head"><b>{t.local}</b><span>● {t.noUpload}</span></div>
    <label className="dt-field">{L.pattern}
      <span className={`dt-regex-input${error ? " is-bad" : ""}`} dir="ltr"><span aria-hidden="true">/</span><input value={pattern} spellCheck={false} autoCapitalize="off" autoCorrect="off" onChange={e => setPattern(e.target.value)} /><span aria-hidden="true">/{flags}</span></span>
    </label>
    <div className="dt-flags" role="group" aria-label={L.flags}>
      {FLAGS.map(f => <button key={f} type="button" className={`dt-btn dt-flag${flags.includes(f) ? " is-on" : ""}`} aria-pressed={flags.includes(f)} title={L.flagNames[f]} onClick={() => toggle(f)}><code>{f}</code> <span>{L.flagNames[f]}</span></button>)}
    </div>
    {error && <p className="dt-error-line" role="alert">{error}</p>}
    <div className="dt-regex-grid">
      <DropZone locale={locale} onText={setText}>
        <label>{L.testText}<textarea value={text} dir="auto" spellCheck={false} onChange={e => setText(e.target.value)} /></label>
      </DropZone>
      <div>
        <p className="dt-label">{ok ? (matches.length ? fmt(L.matchCount, { n: matches.length + (ok.truncated ? "+" : "") }) : L.noMatch) : "—"}</p>
        <pre className="dt-out dt-regex-preview" dir="auto" data-output>{pieces.map((p, i) => p.match < 0 ? <span key={i}>{p.text}</span> : <mark key={i} className={p.match % 2 ? "is-odd" : ""} title={`#${p.match + 1} @ ${matches[p.match].index}`}>{p.text}</mark>)}</pre>
      </div>
    </div>
    {matches.length > 0 && <div className="dt-out dt-table-wrap"><table className="dt-table">
      <thead><tr><th>#</th><th>{L.index}</th><th>{L.match}</th>{Array.from({ length: groupCount }, (_, i) => <th key={i}>${i + 1}{names[i] ? ` ‹${names[i]}›` : ""}</th>)}</tr></thead>
      <tbody>{(showAll ? matches : matches.slice(0, SHOW_ROWS)).map((m, i) => <tr key={i}><td>{i + 1}</td><td>{m.index}</td><td><code>{m.text || L.emptyMatch}</code></td>{Array.from({ length: groupCount }, (_, g) => <td key={g}><code>{m.groups[g] ?? "—"}</code></td>)}</tr>)}</tbody>
    </table>{!showAll && matches.length > SHOW_ROWS && <button type="button" className="dt-btn" onClick={() => setShowAll(true)}>{L.showAll}</button>}</div>}
    <div className="dt-regex-grid">
      <label className="dt-field">{L.replaceWith}<input value={replace} dir="ltr" placeholder="$<year>/$<month>/$<day>  ·  $1" spellCheck={false} onChange={e => setReplace(e.target.value)} /></label>
      {ok?.replaced != null && <label>{L.replaceResult}<textarea readOnly value={ok.replaced} dir="auto" /></label>}
    </div>
    <div className="dt-actions-row">
      <CopyButton locale={locale} label={t.copy} getText={() => ok?.replaced ?? matches.map(m => m.text).join("\n")} disabled={!matches.length} />
      <div className="actions"><CopyButton locale={locale} className="dt-btn" label={L.copyLiteral} getText={() => regexLiteral(pattern, flags)} />
        <button type="button" onClick={() => { setPattern(examplePattern); setFlags("g"); setText(exampleText); setReplace(""); }}>{t.reset}</button></div>
    </div>
  </section>;
}
