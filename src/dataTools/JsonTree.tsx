// Virtualised, keyboard-navigable JSON tree. Rows are a flat list of visible nodes;
// only the rows inside the viewport are in the DOM, so multi-megabyte documents stay smooth.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { Locale } from "../i18n";
import { jsonPath, rawValue, visibleRows, type JsonDoc, type JsonFilter, type JsonNode } from "./jsonModel";
import { dataLabels, fmt } from "./labels";

export const ROW = 24;
const OVERSCAN = 12;
const MAX_VALUE = 240;

function markQuery(text: string, query: string): ReactNode {
  if (!query) return text;
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (at < 0) return text;
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + query.length)}</mark>{text.slice(at + query.length)}</>;
}

export function JsonTree({ doc, version, filter, query, locale, active, setActive, onToggle, onPick, highlight }: {
  doc: JsonDoc; version: number; filter: JsonFilter | null; query: string; locale: Locale; highlight?: Set<JsonNode>;
  active: JsonNode | null; setActive: (node: JsonNode) => void; onToggle: (node: JsonNode, open?: boolean) => void; onPick: (node: JsonNode) => void;
}) {
  const L = dataLabels(locale);
  const box = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(0);
  // version and highlight change when open state is mutated in place.
  const rows = useMemo(() => visibleRows(doc, filter), [doc, version, filter, highlight]);
  const index = active ? rows.indexOf(active) : -1;

  useEffect(() => {
    const el = box.current; if (!el) return;
    const measure = () => setHeight(el.clientHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure); ro.observe(el); return () => ro.disconnect();
  }, []);

  // Keep the active row in view when it moves by keyboard.
  useEffect(() => {
    const el = box.current; if (!el || index < 0 || !height) return;
    const top = index * ROW;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW > el.scrollTop + height) el.scrollTop = top + ROW - height;
  }, [index, height]);

  const viewport = height || ROW * 40; // jsdom / first paint: render a reasonable first window
  const first = Math.max(0, Math.floor(scrollTop / ROW) - OVERSCAN);
  const last = Math.min(rows.length, Math.ceil((scrollTop + viewport) / ROW) + OVERSCAN);

  const move = (to: number) => { if (rows.length) setActive(rows[Math.max(0, Math.min(rows.length - 1, to))]); };
  const onKeyDown = (e: KeyboardEvent) => {
    const node = active && index >= 0 ? active : null;
    const page = Math.max(1, Math.floor(viewport / ROW) - 1);
    switch (e.key) {
      case "ArrowDown": move(index + 1); break;
      case "ArrowUp": move(index < 0 ? 0 : index - 1); break;
      case "PageDown": move(index + page); break;
      case "PageUp": move(index - page); break;
      case "Home": move(0); break;
      case "End": move(rows.length - 1); break;
      case "ArrowRight": if (!node) move(0); else if (node.children?.length && !node.open) onToggle(node, true); else if (node.children?.length) move(index + 1); break;
      case "ArrowLeft": if (!node) move(0); else if (node.children?.length && node.open && node.parent) onToggle(node, false); else if (node.parent) setActive(node.parent); break;
      case " ": if (node?.children?.length) onToggle(node); break;
      case "Enter": if (node) onPick(node); break;
      default: return;
    }
    e.preventDefault();
  };

  const rowsOut: ReactNode[] = [];
  for (let r = first; r < last; r++) {
    const node = rows[r], container = Boolean(node.children);
    const count = node.children?.length ?? 0;
    const summary = node.type === "object" ? fmt(L.keys, { n: count }) : fmt(L.items, { n: count });
    let value: ReactNode;
    if (container) {
      const [o, c] = node.type === "object" ? ["{", "}"] : ["[", "]"];
      value = node.open && count ? <><span className="dt-punct">{o}</span><span className="dt-count">{summary}</span></>
        : <><span className="dt-punct">{o}{count ? "…" : ""}{c}</span>{count > 0 && <span className="dt-count">{summary}</span>}</>;
    } else {
      const raw = rawValue(doc, node);
      value = <span className={`dt-v dt-v-${node.type}`}>{markQuery(raw.length > MAX_VALUE ? raw.slice(0, MAX_VALUE) + "…" : raw, query)}</span>;
    }
    rowsOut.push(<div key={node.id} id={`dt-node-${node.id}`} role="treeitem" aria-level={node.depth + 1} aria-selected={node === active}
      aria-expanded={container && count ? node.open : undefined}
      className={`dt-row${node === active ? " is-active" : ""}${filter?.matched.has(node) || highlight?.has(node) ? " is-match" : ""}`}
      style={{ top: r * ROW, paddingInlineStart: 8 + node.depth * 16 }}
      title={jsonPath(node)}
      onClick={() => { setActive(node); onPick(node); }}>
      {container && count ? <span className={`dt-caret${node.open ? " is-open" : ""}`} aria-hidden="true" onClick={e => { e.stopPropagation(); setActive(node); onToggle(node); }}>▸</span> : <span className="dt-caret-space" />}
      {node.key !== null && <><span className={typeof node.key === "number" ? "dt-index" : "dt-key"}>{typeof node.key === "number" ? node.key : markQuery(node.key, query)}</span><span className="dt-colon">:</span></>}
      {value}
    </div>);
  }

  return <div ref={box} className="dt-tree" role="tree" tabIndex={0} aria-label={L.tree} dir="ltr"
    aria-activedescendant={active && index >= first && index < last ? `dt-node-${active.id}` : undefined}
    onKeyDown={onKeyDown} onScroll={e => setScrollTop(e.currentTarget.scrollTop)}>
    <div className="dt-tree-inner" style={{ height: rows.length * ROW }}>{rowsOut}</div>
  </div>;
}
