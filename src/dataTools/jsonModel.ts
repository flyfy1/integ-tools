/**
 * JSON model for the JSON formatter: a strict, iterative parser that keeps every
 * value's source span (so large integers and string escapes survive formatting
 * unchanged), precise error locations, a formatter, and the flat row model the
 * virtualised tree renders. Pure TypeScript: no DOM, no JSX.
 */

export type JsonType = "object" | "array" | "string" | "number" | "boolean" | "null";
export type JsonNode = {
  /** Document-order index (0 = root). */
  id: number;
  /** Property name, array index, or null for the root. */
  key: string | number | null;
  type: JsonType;
  /** Source span of the value (for primitives: the token itself). */
  start: number;
  end: number;
  parent: JsonNode | null;
  depth: number;
  children?: JsonNode[];
  /** Total nodes in this subtree, including itself. */
  size: number;
  open: boolean;
};
export type JsonDoc = { text: string; root: JsonNode; nodes: JsonNode[]; maxDepth: number };
export type JsonErrorCode = "empty" | "end" | "unexpected" | "trailing-comma" | "single-quote" | "unquoted-key" | "bad-escape" | "control-char" | "bad-number" | "extra" | "too-deep";
export class JsonSyntaxError extends Error {
  code: JsonErrorCode; offset: number; line: number; column: number; found: string; expected: string;
  constructor(code: JsonErrorCode, offset: number, line: number, column: number, found: string, expected: string) {
    super(`${code} at line ${line}, column ${column}`);
    this.code = code; this.offset = offset; this.line = line; this.column = column; this.found = found; this.expected = expected;
  }
}

export const MAX_DEPTH = 4000;

/** Line and column (1-based) of a character offset. */
export function lineColumn(text: string, offset: number) {
  let line = 1, last = -1;
  for (let i = text.indexOf("\n"); i !== -1 && i < offset; i = text.indexOf("\n", i + 1)) { line++; last = i; }
  return { line, column: offset - last };
}

const isWs = (c: number) => c === 32 || c === 10 || c === 13 || c === 9;

/** Parses strict JSON (RFC 8259) without recursion. Throws JsonSyntaxError. */
export function parseJsonDoc(text: string): JsonDoc {
  const n = text.length;
  let i = 0, maxDepth = 0;
  const nodes: JsonNode[] = [];
  const fail = (code: JsonErrorCode, at: number, expected = ""): never => {
    const { line, column } = lineColumn(text, at);
    const found = at >= n ? "" : text.slice(at, at + 1);
    throw new JsonSyntaxError(code, at, line, column, found, expected);
  };
  const skip = () => { while (i < n && isWs(text.charCodeAt(i))) i++; };
  const scanString = () => { // i at opening quote; returns end (exclusive) of the token
    const begin = i; i++;
    while (i < n) {
      const c = text.charCodeAt(i);
      if (c === 34) { i++; return begin; }
      if (c === 92) {
        const e = text[i + 1];
        if (e === "u") { if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) fail("bad-escape", i); i += 6; continue; }
        if (e === undefined || !"\"\\/bfnrt".includes(e)) fail("bad-escape", i);
        i += 2; continue;
      }
      if (c < 32) fail("control-char", i);
      i++;
    }
    return fail("end", n, '"');
  };
  const scanNumber = () => {
    const m = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y; m.lastIndex = i;
    const r = m.exec(text);
    if (!r || !r[0] || r[0] === "-") fail("bad-number", i);
    i += r![0].length;
    const next = text[i];
    if (next !== undefined && /[\w.]/.test(next)) fail("bad-number", i);
  };
  const decodeKey = (s: number, e: number) => { const raw = text.slice(s + 1, e - 1); return raw.includes("\\") ? JSON.parse(text.slice(s, e)) as string : raw; };

  type Frame = { node: JsonNode; state: "first" | "next" };
  const stack: Frame[] = [];
  let pendingKey: string | number | null = null;

  const valueStart = (parent: JsonNode | null): JsonNode | null => {
    skip();
    if (i >= n) return fail("end", n, "value");
    const c = text[i];
    const node: JsonNode = { id: nodes.length, key: pendingKey, type: "null", start: i, end: i, parent, depth: parent ? parent.depth + 1 : 0, size: 1, open: false };
    if (node.depth > MAX_DEPTH) fail("too-deep", i);
    if (node.depth > maxDepth) maxDepth = node.depth;
    nodes.push(node);
    if (parent) parent.children!.push(node);
    if (c === "{" || c === "[") { node.type = c === "{" ? "object" : "array"; node.children = []; i++; stack.push({ node, state: "first" }); return node; }
    if (c === '"') { scanString(); node.type = "string"; }
    else if (c === "-" || (c >= "0" && c <= "9")) { scanNumber(); node.type = "number"; }
    else if (text.startsWith("true", i)) { i += 4; node.type = "boolean"; }
    else if (text.startsWith("false", i)) { i += 5; node.type = "boolean"; }
    else if (text.startsWith("null", i)) { i += 4; node.type = "null"; }
    else if (c === "'") fail("single-quote", i);
    else fail("unexpected", i, "value");
    node.end = i;
    return null;
  };

  if (!text.trim()) fail("empty", 0);
  valueStart(null);
  const root = nodes[0];
  while (stack.length) {
    const frame = stack[stack.length - 1], node = frame.node, isObj = node.type === "object";
    skip();
    const close = isObj ? "}" : "]";
    if (i >= n) fail("end", n, close);
    if (frame.state === "first" && text[i] === close) { i++; node.end = i; stack.pop(); continue; }
    if (frame.state === "next") {
      if (text[i] === close) { i++; node.end = i; stack.pop(); continue; }
      if (text[i] !== ",") fail("unexpected", i, `, ${close}`);
      i++; skip();
      if (text[i] === close) fail("trailing-comma", i - 1);
    }
    frame.state = "next";
    if (isObj) {
      skip();
      if (text[i] === "'") fail("single-quote", i);
      if (text[i] !== '"') fail(i >= n ? "end" : /[A-Za-z_$]/.test(text[i]) ? "unquoted-key" : "unexpected", i, '"');
      const ks = i; scanString(); pendingKey = decodeKey(ks, i);
      skip();
      if (text[i] !== ":") fail(i >= n ? "end" : "unexpected", i, ":");
      i++;
    } else pendingKey = node.children!.length;
    valueStart(node);
  }
  skip();
  if (i < n) fail("extra", i);
  // Subtree sizes: children always come after parents in document order.
  for (let k = nodes.length - 1; k > 0; k--) nodes[k].parent!.size += nodes[k].size;
  root.open = true;
  return { text, root, nodes, maxDepth };
}

/** Re-serialises the document. Numbers and strings are copied verbatim from the source. */
export function formatJsonDoc(doc: JsonDoc, indent: string | number = 2): string {
  const pad = typeof indent === "number" ? " ".repeat(indent) : indent;
  const { text } = doc, out: string[] = [];
  const nl = pad ? "\n" : "", colon = pad ? ": " : ":";
  const keyText = (node: JsonNode) => JSON.stringify(node.key);
  // Iterative walk: [node, childIndex]
  const walk: [JsonNode, number][] = [];
  const open = (node: JsonNode) => {
    if (node.parent && node.parent.type === "object") out.push(keyText(node) + colon);
    if (!node.children) { out.push(text.slice(node.start, node.end)); return; }
    if (!node.children.length) { out.push(node.type === "object" ? "{}" : "[]"); return; }
    out.push(node.type === "object" ? "{" : "["); walk.push([node, 0]);
  };
  open(doc.root);
  while (walk.length) {
    const top = walk[walk.length - 1], [node, idx] = top, kids = node.children!;
    if (idx >= kids.length) { walk.pop(); out.push(nl + pad.repeat(walk.length) + (node.type === "object" ? "}" : "]")); continue; }
    top[1]++;
    out.push((idx ? "," : "") + nl + pad.repeat(walk.length));
    open(kids[idx]);
  }
  return out.join("");
}

const IDENT = /^[A-Za-z_$][\w$]*$/;
/** JSONPath of a node, e.g. $.users[0].name or $['odd key']. */
export function jsonPath(node: JsonNode): string {
  const parts: string[] = [];
  for (let x: JsonNode | null = node; x && x.parent; x = x.parent) {
    parts.push(typeof x.key === "number" ? `[${x.key}]` : IDENT.test(x.key!) ? `.${x.key}` : `['${String(x.key).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}']`);
  }
  return "$" + parts.reverse().join("");
}

/** JavaScript accessor for a node, e.g. data.users[0]["odd key"]. */
export function jsPath(node: JsonNode, root = "data"): string {
  return root + jsonPath(node).slice(1).replace(/\['((?:\\.|[^'])*)'\]/g, (_, k: string) => `[${JSON.stringify(k.replace(/\\(.)/g, "$1"))}]`);
}

/** The decoded JavaScript value of a primitive node (numbers may lose precision; use rawValue for display). */
export const rawValue = (doc: JsonDoc, node: JsonNode) => doc.text.slice(node.start, node.end);
export function primitiveValue(doc: JsonDoc, node: JsonNode): unknown { return JSON.parse(rawValue(doc, node)); }

export type JsonFilter = { keep: Set<JsonNode>; matched: Set<JsonNode>; matches: JsonNode[]; truncated: boolean };

/**
 * Visible rows in document order: open containers show their children. With a filter,
 * only matches, their ancestors and anything inside a match are shown.
 */
export function visibleRows(doc: JsonDoc, filter?: JsonFilter | null): JsonNode[] {
  const rows: JsonNode[] = [];
  const stack: [JsonNode, boolean][] = [[doc.root, false]];
  while (stack.length) {
    const [node, inside] = stack.pop()!;
    rows.push(node);
    const kids = node.children;
    if (!kids || !kids.length || !node.open) continue;
    const childInside = inside || Boolean(filter?.matched.has(node));
    for (let k = kids.length - 1; k >= 0; k--) if (!filter || childInside || filter.keep.has(kids[k])) stack.push([kids[k], childInside]);
  }
  return rows;
}

/**
 * Case-insensitive matches in keys and primitive values (source text). Ancestors of
 * matches are opened so every match is visible.
 */
export function searchDoc(doc: JsonDoc, query: string, limit = 20000): JsonFilter {
  const q = query.toLowerCase(), keep = new Set<JsonNode>(), matched = new Set<JsonNode>(), matches: JsonNode[] = [];
  let truncated = false;
  if (!q) return { keep, matched, matches, truncated };
  for (const node of doc.nodes) {
    const keyHit = node.key !== null && String(node.key).toLowerCase().includes(q);
    const valueHit = !node.children && doc.text.slice(node.start, node.end).toLowerCase().includes(q);
    if (!keyHit && !valueHit) continue;
    if (matches.length >= limit) { truncated = true; break; }
    matches.push(node); matched.add(node);
    for (let x: JsonNode | null = node; x && !keep.has(x); x = x.parent) keep.add(x);
  }
  for (const node of keep) if (node.children && !matched.has(node)) node.open = true;
  doc.root.open = true;
  return { keep, matched, matches, truncated };
}

export function setOpenAll(doc: JsonDoc, open: boolean) { for (const node of doc.nodes) if (node.children) node.open = open; doc.root.open = true; }
/** Opens every container above the given depth and closes the rest. */
export function openToDepth(doc: JsonDoc, depth: number) { for (const node of doc.nodes) if (node.children) node.open = node.depth < depth; doc.root.open = true; }

export function describeSize(bytes: number) { return bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`; }
