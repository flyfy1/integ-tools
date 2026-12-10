// Markdown editor with a live rendered preview (and the HTML source), a draft kept in
// this browser, file open/drop, and .md/.html downloads. The HTML comes only from
// markdownToHtml, which escapes all text and keeps only safe link schemes.
import { useEffect, useMemo, useState } from "react";
import { copy, type Locale } from "../i18n";
import { toolUse } from "../analytics";
import { markdownToHtml } from "../engines/developer";
import { dataLabels } from "./labels";
import { CopyButton, DropZone, OpenFileButton, downloadText, loadDraft, runShortcut, saveDraft } from "./kit";
import "./dataTools.css";

const DRAFT = "markdown-preview.draft";
const page = (body: string) => `<!doctype html>\n<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Markdown</title>\n<style>body{max-width:760px;margin:40px auto;padding:0 20px;font:16px/1.65 system-ui,sans-serif}pre{background:#f4f4f4;padding:12px;overflow:auto}code{font-family:ui-monospace,monospace}table{border-collapse:collapse}th,td{border:1px solid #ccc;padding:6px 10px}blockquote{margin:0;padding-left:14px;border-left:4px solid #ddd;color:#555}img{max-width:100%}</style></head>\n<body>\n${body}\n</body></html>\n`;

export function MarkdownPreview({ locale, example }: { locale: Locale; example: string }) {
  const t = copy[locale], L = dataLabels(locale);
  const [text, setText] = useState(() => loadDraft(DRAFT, example));
  const [source, setSource] = useState(text);
  const [view, setView] = useState<"edit" | "preview" | "html">("edit");
  useEffect(() => { const id = setTimeout(() => { setSource(text); saveDraft(DRAFT, text, example); }, text.length > 200_000 ? 400 : 120); return () => clearTimeout(id); }, [text, example]);
  const html = useMemo(() => markdownToHtml(source), [source]);
  const run = () => { toolUse(); setSource(text); setView(v => v === "edit" ? "preview" : v); };

  return <section className="workbench dt dt-md" onKeyDown={runShortcut(run)}>
    <div className="work-head"><b>{t.local}</b><span>● {t.noUpload}</span></div>
    <div className="dt-toolbar">
      <OpenFileButton locale={locale} accept=".md,.markdown,.txt,text/markdown,text/plain" onText={setText} />
      <button type="button" className="dt-btn" onClick={() => downloadText(text, "document.md", "text/markdown")}>{L.downloadMd}</button>
      <button type="button" className="dt-btn" onClick={() => downloadText(page(html), "document.html", "text/html")}>{L.downloadHtml}</button>
      <span className="dt-status">{L.draftSaved}</span>
    </div>
    <div className="dt-tabs dt-tabs-3" role="tablist">
      {(["edit", "preview", "html"] as const).map(v => <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? "is-active" : ""} onClick={() => setView(v)}>{v === "edit" ? L.edit : v === "preview" ? L.preview : L.html}</button>)}
    </div>
    <div className="dt-split" data-view={view}>
      <DropZone locale={locale} className="dt-pane dt-pane-text" onText={setText}>
        <label>{t.input}<textarea value={text} dir="auto" onChange={e => setText(e.target.value)} /></label>
      </DropZone>
      <div className="dt-pane dt-pane-out">
        <div className="dt-seg dt-md-switch" role="group">
          <button type="button" className={`dt-btn${view !== "html" ? " is-on" : ""}`} aria-pressed={view !== "html"} onClick={() => setView("preview")}>{L.preview}</button>
          <button type="button" className={`dt-btn${view === "html" ? " is-on" : ""}`} aria-pressed={view === "html"} onClick={() => setView("html")}>{L.html}</button>
        </div>
        {view === "html" ? <textarea className="dt-md-html" readOnly value={html} dir="ltr" aria-label={L.html} />
          : <div className="dt-out dt-md-preview" data-output dangerouslySetInnerHTML={{ __html: html }} />}
      </div>
    </div>
    <div className="dt-actions-row">
      <CopyButton locale={locale} label={`${t.copy} HTML`} getText={() => html} disabled={!html} />
      <div className="actions"><button type="button" onClick={() => setText(example)}>{t.reset}</button></div>
    </div>
  </section>;
}
