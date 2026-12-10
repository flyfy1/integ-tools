/**
 * Converters for the JSON tool family. Inputs are parsed with parseJsonDoc so errors
 * carry exact positions and numbers keep their source text (large IDs survive).
 * Pure TypeScript.
 */
import { parseJsonDoc, rawValue, type JsonDoc, type JsonNode } from "./jsonModel.ts";

/** A JSON number kept as its source text. */
export class RawNumber { raw: string; constructor(raw: string) { this.raw = raw; } toString() { return this.raw; } toJSON() { return Number(this.raw); } }
export type Plain = null | boolean | string | RawNumber | Plain[] | { [key: string]: Plain };

export function plainFromDoc(doc: JsonDoc, node: JsonNode = doc.root): Plain {
  // Iterative build to survive deep nesting.
  const build = (n: JsonNode): Plain => {
    if (n.type === "number") return new RawNumber(rawValue(doc, n));
    if (!n.children) return JSON.parse(rawValue(doc, n)) as Plain;
    return n.type === "array" ? [] : Object.create(null) as Record<string, Plain>;
  };
  const root = build(node);
  const stack: [JsonNode, Plain][] = [[node, root]];
  while (stack.length) {
    const [n, target] = stack.pop()!;
    for (const child of n.children ?? []) {
      const value = build(child);
      if (Array.isArray(target)) target.push(value); else (target as Record<string, Plain>)[String(child.key)] = value;
      if (child.children) stack.push([child, value]);
    }
  }
  return root;
}
export const parsePlain = (text: string): Plain => plainFromDoc(parseJsonDoc(text));
const isObj = (v: Plain): v is { [key: string]: Plain } => v !== null && typeof v === "object" && !Array.isArray(v) && !(v instanceof RawNumber);

/* ---------- YAML ---------- */
const YAML_RESERVED = /^(?:~|null|true|false|yes|no|on|off|y|n)$/i;
const looksNumeric = (s: string) => /^[-+]?(?:\d[\d_]*)?(?:\.\d*)?(?:e[-+]?\d+)?$/i.test(s) && /\d/.test(s) || /^0x[\da-f]+$|^0o[0-7]+$|^[-+]?\.(?:inf|nan)$/i.test(s);
function yamlString(s: string, indent: string): string {
  if (s.includes("\n") && !/[\r\t]/.test(s) && !/^\s/.test(s)) {
    const chomp = s.endsWith("\n") ? (s.endsWith("\n\n") ? "+" : "") : "-";
    const body = (s.endsWith("\n") ? s.slice(0, -1) : s).split("\n").map(line => line ? indent + "  " + line : "").join("\n");
    return `|${chomp}\n${body}`;
  }
  const plain = s !== "" && !YAML_RESERVED.test(s) && !looksNumeric(s) && !/^[\s\-?:,[\]{}#&*!|>'"%@`]/.test(s) && !/\s$/.test(s) && !/: |:$| #|[\u0000-\u001f]/.test(s);
  return plain ? s : JSON.stringify(s);
}
const yamlKey = (k: string) => /^[A-Za-z_ -￿][\w.\- -￿ ]*$/.test(k) && !/\s$/.test(k) && !YAML_RESERVED.test(k) ? k : JSON.stringify(k);
function yamlScalar(v: Plain, indent: string): string {
  if (v === null) return "null";
  if (v instanceof RawNumber) return v.raw;
  if (typeof v === "boolean") return String(v);
  if (typeof v === "string") return yamlString(v, indent);
  return Array.isArray(v) ? "[]" : "{}";
}
const isEmptyContainer = (v: Plain) => (Array.isArray(v) && !v.length) || (isObj(v) && !Object.keys(v).length);
export function toYaml(value: Plain, indent = ""): string {
  if (Array.isArray(value) && value.length) {
    return value.map(item => {
      if ((Array.isArray(item) || isObj(item)) && !isEmptyContainer(item)) {
        const inner = toYaml(item, indent + "  ");
        return `${indent}- ${inner.slice(indent.length + 2)}`;
      }
      return `${indent}- ${yamlScalar(item, indent)}`;
    }).join("\n");
  }
  if (isObj(value) && Object.keys(value).length) {
    return Object.entries(value).map(([k, v]) => {
      if ((Array.isArray(v) || isObj(v)) && !isEmptyContainer(v)) return `${indent}${yamlKey(k)}:\n${toYaml(v, Array.isArray(v) ? indent : indent + "  ")}`;
      return `${indent}${yamlKey(k)}: ${yamlScalar(v, indent)}`;
    }).join("\n");
  }
  return indent + yamlScalar(value, indent);
}

/* ---------- CSV ---------- */
export type CsvOptions = { delimiter?: string; flatten?: boolean };
export type CsvTable = { headers: string[]; rows: string[][]; source: string };
const cellText = (v: Plain): string => v === null ? "" : v instanceof RawNumber ? v.raw : typeof v === "string" ? v : typeof v === "boolean" ? String(v) : JSON.stringify(v);
function flattenInto(out: Record<string, Plain>, value: Plain, prefix: string) {
  if (isObj(value) && Object.keys(value).length) { for (const [k, v] of Object.entries(value)) flattenInto(out, v, prefix ? `${prefix}.${k}` : k); return; }
  out[prefix || "value"] = value;
}
/** Finds the rows: the array itself, or the first array of objects inside an object (e.g. {"data": [...]}). */
export function findRows(value: Plain): { rows: Plain[]; source: string } {
  if (Array.isArray(value)) return { rows: value, source: "$" };
  if (isObj(value)) for (const [k, v] of Object.entries(value)) if (Array.isArray(v) && v.some(isObj)) return { rows: v, source: `$.${k}` };
  return { rows: [value], source: "$" };
}
export function toCsvTable(value: Plain, options: CsvOptions = {}): CsvTable {
  const { rows, source } = findRows(value);
  const records = rows.map(row => {
    if (!isObj(row)) return { value: row } as Record<string, Plain>;
    if (options.flatten === false) return row;
    const flat: Record<string, Plain> = {}; flattenInto(flat, row, ""); return flat;
  });
  const headers: string[] = [], seen = new Set<string>();
  for (const r of records) for (const k of Object.keys(r)) if (!seen.has(k)) { seen.add(k); headers.push(k); }
  return { headers, rows: records.map(r => headers.map(h => h in r ? cellText(r[h]) : "")), source };
}
/** CSV text. quoteAll wraps every field in quotes; otherwise only fields that need it (RFC 4180). */
export function csvText(table: CsvTable, delimiter = ",", quoteAll = false): string {
  const quote = (s: string) => quoteAll || s.includes(delimiter) || /["\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  return [table.headers, ...table.rows].map(r => r.map(quote).join(delimiter)).join("\r\n");
}

/* ---------- TypeScript ---------- */
type Shape = { kinds: Set<string>; fields: Map<string, { shape: Shape; count: number }>; objects: number; items: Shape | null };
const newShape = (): Shape => ({ kinds: new Set(), fields: new Map(), objects: 0, items: null });
function addToShape(shape: Shape, value: Plain) {
  if (value === null) shape.kinds.add("null");
  else if (value instanceof RawNumber) shape.kinds.add("number");
  else if (typeof value === "string" || typeof value === "boolean") shape.kinds.add(typeof value);
  else if (Array.isArray(value)) { shape.kinds.add("array"); shape.items ??= newShape(); for (const item of value) addToShape(shape.items, item); }
  else {
    shape.kinds.add("object"); shape.objects++;
    for (const [k, v] of Object.entries(value)) { let f = shape.fields.get(k); if (!f) { f = { shape: newShape(), count: 0 }; shape.fields.set(k, f); } f.count++; addToShape(f.shape, v); }
  }
}
const pascal = (s: string) => (s.match(/[\p{L}\p{N}]+/gu) || []).map(w => w[0].toUpperCase() + w.slice(1)).join("").replace(/^(\d)/, "T$1") || "Item";
const singular = (s: string) => /ies$/i.test(s) ? s.slice(0, -3) + "y" : /(?:ses|xes|ches|shes)$/i.test(s) ? s.slice(0, -2) : /[^s]s$/i.test(s) ? s.slice(0, -1) : s + "Item";
const tsKey = (key: string) => /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);

export type TsOptions = { style?: "type" | "interface"; optionalNull?: boolean };
/** Infers named TypeScript declarations; keys missing from some array items become optional. */
export function inferTypeScript(value: Plain, rootName = "Root", options: TsOptions = {}): string {
  const style = options.style ?? "type";
  const root = newShape(); addToShape(root, value);
  const decls: string[] = [], used = new Set<string>();
  const unique = (name: string) => { let n = name, i = 2; while (used.has(n)) n = name + i++; used.add(n); return n; };
  const queue: [string, Shape][] = [];
  const render = (shape: Shape, hint: string): string => {
    const parts: string[] = [];
    for (const kind of ["string", "number", "boolean"]) if (shape.kinds.has(kind)) parts.push(kind);
    if (shape.kinds.has("object")) {
      if (!shape.fields.size) parts.push("Record<string, unknown>");
      else { const name = unique(pascal(hint)); queue.push([name, shape]); parts.push(name); }
    }
    if (shape.kinds.has("array")) {
      const inner = shape.items && shape.items.kinds.size ? render(shape.items, singular(hint)) : "unknown";
      parts.push(inner.includes(" | ") ? `(${inner})[]` : `${inner}[]`);
    }
    if (shape.kinds.has("null")) parts.push("null");
    return parts.length ? parts.join(" | ") : "unknown";
  };
  used.add(rootName);
  const top = root.kinds.size === 1 && root.kinds.has("object") && root.fields.size ? null : render(root, rootName);
  if (top !== null) decls.push(`export type ${rootName} = ${top};`);
  else queue.unshift([rootName, root]);
  for (let i = 0; i < queue.length; i++) {
    const [name, shape] = queue[i];
    const body = [...shape.fields].map(([k, f]) => {
      const optional = f.count < shape.objects || (options.optionalNull && f.shape.kinds.has("null"));
      return `  ${tsKey(k)}${optional ? "?" : ""}: ${render(f.shape, k)};`;
    }).join("\n");
    decls.push(style === "interface" ? `export interface ${name} {\n${body}\n}` : `export type ${name} = {\n${body}\n};`);
  }
  return decls.join("\n\n") + "\n";
}

/* ---------- JSON Lines ---------- */
export type JsonlLine = { line: number; status: "ok" | "blank" | "error"; error?: { code: string; column: number; found: string; expected: string }; keys?: string[] };
export type JsonlReport = { lines: JsonlLine[]; valid: number; invalid: number; blank: number; keyCounts: [string, number][] };
export function inspectJsonLines(text: string): JsonlReport {
  const lines: JsonlLine[] = [], keyCounts = new Map<string, number>();
  let valid = 0, invalid = 0, blank = 0;
  text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n").forEach((src, i) => {
    if (!src.trim()) { blank++; lines.push({ line: i + 1, status: "blank" }); return; }
    try {
      const doc = parseJsonDoc(src);
      const keys = doc.root.type === "object" ? doc.root.children!.map(c => String(c.key)) : undefined;
      for (const k of keys ?? []) keyCounts.set(k, (keyCounts.get(k) || 0) + 1);
      valid++; lines.push({ line: i + 1, status: "ok", keys });
    } catch (e) {
      const err = e as { code: string; column: number; found: string; expected: string };
      invalid++; lines.push({ line: i + 1, status: "error", error: { code: err.code, column: err.column, found: err.found, expected: err.expected } });
    }
  });
  return { lines, valid, invalid, blank, keyCounts: [...keyCounts].sort((a, b) => b[1] - a[1]) };
}

/* ---------- JSONPath ---------- */
export type PathHit = { path: string; value: unknown };
type Step = { kind: "child" | "descend"; sel: Sel };
type Sel = { t: "name"; name: string } | { t: "wild" } | { t: "index"; i: number } | { t: "slice"; start?: number; end?: number; step?: number } | { t: "union"; items: Sel[] } | { t: "filter"; expr: string };
const IDENT = /^[A-Za-z_$][\w$]*$/;
const childPath = (base: string, key: string | number) => typeof key === "number" ? `${base}[${key}]` : IDENT.test(key) ? `${base}.${key}` : `${base}['${key.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}']`;

function parsePath(path: string): Step[] {
  const p = path.trim();
  if (!p.startsWith("$")) throw new Error("JSONPath must start with $.");
  const steps: Step[] = [];
  let i = 1;
  const bracket = (): Sel => {
    const end = (() => { let depth = 0, q = ""; for (let j = i; j < p.length; j++) { const c = p[j]; if (q) { if (c === "\\") j++; else if (c === q) q = ""; continue; } if (c === "'" || c === '"') q = c; else if (c === "[" || c === "(") depth++; else if (c === ")") depth--; else if (c === "]") { if (depth === 1) return j; depth--; } } return -1; })();
    if (end < 0) throw new Error("Unclosed JSONPath bracket.");
    const body = p.slice(i + 1, end).trim(); i = end + 1;
    if (body.startsWith("?")) return { t: "filter", expr: body.slice(1).trim().replace(/^\(|\)$/g, "") };
    const parts: string[] = []; let cur = "", q = "";
    for (let j = 0; j < body.length; j++) { const c = body[j]; if (q) { cur += c; if (c === "\\") cur += body[++j] ?? ""; else if (c === q) q = ""; continue; } if (c === "'" || c === '"') q = c; if (c === "," && !q) { parts.push(cur.trim()); cur = ""; } else cur += c; }
    parts.push(cur.trim());
    const one = (s: string): Sel => {
      if (s === "*") return { t: "wild" };
      const quoted = s.match(/^(['"])((?:\\.|(?!\1).)*)\1$/); if (quoted) return { t: "name", name: quoted[2].replace(/\\(.)/g, "$1") };
      if (/^-?\d+$/.test(s)) return { t: "index", i: Number(s) };
      const slice = s.match(/^(-?\d*)\s*:\s*(-?\d*)(?:\s*:\s*(-?\d*))?$/); if (slice) return { t: "slice", start: slice[1] ? Number(slice[1]) : undefined, end: slice[2] ? Number(slice[2]) : undefined, step: slice[3] ? Number(slice[3]) : undefined };
      throw new Error(`Unsupported bracket selector: ${s}`);
    };
    return parts.length > 1 ? { t: "union", items: parts.map(one) } : one(parts[0]);
  };
  while (i < p.length) {
    if (p.startsWith("..", i)) {
      i += 2;
      if (p[i] === "[") { steps.push({ kind: "descend", sel: bracket() }); continue; }
      const m = p.slice(i).match(/^(\*|[A-Za-z_$][\w$-]*)/); if (!m) throw new Error(`Expected a name after .. at ${i}.`);
      steps.push({ kind: "descend", sel: m[1] === "*" ? { t: "wild" } : { t: "name", name: m[1] } }); i += m[1].length; continue;
    }
    if (p[i] === ".") {
      const m = p.slice(i + 1).match(/^(\*|[A-Za-z_$][\w$-]*)/); if (!m) throw new Error(`Invalid property at character ${i + 1}.`);
      steps.push({ kind: "child", sel: m[1] === "*" ? { t: "wild" } : { t: "name", name: m[1] } }); i += m[1].length + 1; continue;
    }
    if (p[i] === "[") { steps.push({ kind: "child", sel: bracket() }); continue; }
    if (/\s/.test(p[i])) { i++; continue; }
    throw new Error(`Unexpected character "${p[i]}" at ${i}.`);
  }
  return steps;
}

/** Evaluates a filter such as @.price < 10, @.tags, !@.done, @.name == 'Ada' && @.age >= 18. */
function filterMatches(expr: string, item: unknown): boolean {
  const ors = expr.split("||");
  return ors.some(or => or.split("&&").every(term => {
    const t = term.trim();
    const m = t.match(/^(!?)\s*@((?:\.[\w$-]+|\[[^\]]+])*)\s*(?:(==|!=|<=|>=|<|>|=~)\s*(.+))?$/);
    if (!m) throw new Error(`Unsupported filter: ${t}`);
    let value: unknown = item;
    for (const part of m[2].match(/\.[\w$-]+|\[[^\]]+]/g) || []) {
      const key = part.startsWith(".") ? part.slice(1) : part.slice(1, -1).trim().replace(/^(['"])(.*)\1$/, "$2");
      value = value !== null && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined;
    }
    if (!m[3]) return m[1] ? value === undefined || value === null || value === false : value !== undefined && value !== null && value !== false;
    const rawRight = m[4].trim();
    if (m[3] === "=~") { const r = rawRight.match(/^\/(.*)\/([a-z]*)$/); if (!r) throw new Error("=~ needs /regex/"); return typeof value === "string" && new RegExp(r[1], r[2]).test(value); }
    let right: unknown;
    try { right = JSON.parse(rawRight.replace(/^'(.*)'$/, (_, s: string) => JSON.stringify(s))); } catch { throw new Error(`Invalid filter value: ${rawRight}`); }
    switch (m[3]) {
      case "==": return value === right; case "!=": return value !== right;
      case "<": return (value as number) < (right as number); case "<=": return (value as number) <= (right as number);
      case ">": return (value as number) > (right as number); default: return (value as number) >= (right as number);
    }
  }));
}

function select(sel: Sel, value: unknown, path: string, out: PathHit[]) {
  const isArr = Array.isArray(value), isObject = value !== null && typeof value === "object" && !isArr;
  switch (sel.t) {
    case "name": if (isObject && Object.prototype.hasOwnProperty.call(value, sel.name)) out.push({ path: childPath(path, sel.name), value: (value as Record<string, unknown>)[sel.name] }); break;
    case "wild": if (isArr) (value as unknown[]).forEach((v, i) => out.push({ path: childPath(path, i), value: v })); else if (isObject) for (const [k, v] of Object.entries(value as object)) out.push({ path: childPath(path, k), value: v }); break;
    case "index": if (isArr) { const arr = value as unknown[], i = sel.i < 0 ? arr.length + sel.i : sel.i; if (i >= 0 && i < arr.length) out.push({ path: childPath(path, i), value: arr[i] }); } break;
    case "slice": if (isArr) {
      const arr = value as unknown[], n = arr.length, step = sel.step || 1;
      const norm = (x: number | undefined, d: number) => x === undefined ? d : x < 0 ? Math.max(0, n + x) : Math.min(n, x);
      if (step > 0) for (let i = norm(sel.start, 0); i < norm(sel.end, n); i += step) out.push({ path: childPath(path, i), value: arr[i] });
      else for (let i = sel.start === undefined ? n - 1 : norm(sel.start, n - 1); i > (sel.end === undefined ? -1 : norm(sel.end, -1)); i += step) if (i < n) out.push({ path: childPath(path, i), value: arr[i] });
    } break;
    case "union": for (const s of sel.items) select(s, value, path, out); break;
    case "filter": if (isArr) (value as unknown[]).forEach((v, i) => { if (filterMatches(sel.expr, v)) out.push({ path: childPath(path, i), value: v }); }); else if (isObject) for (const [k, v] of Object.entries(value as object)) if (filterMatches(sel.expr, v)) out.push({ path: childPath(path, k), value: v }); break;
  }
}

/** JSONPath query returning normalized paths and values. Supports names, *, .., indexes (incl. negative), slices, unions and simple filters. */
export function queryJsonPath(value: unknown, path: string, limit = 10000): PathHit[] {
  let current: PathHit[] = [{ path: "$", value }];
  for (const step of parsePath(path)) {
    const next: PathHit[] = [];
    for (const hit of current) {
      if (step.kind === "child") { select(step.sel, hit.value, hit.path, next); continue; }
      // Descendant: apply the selector at this node and every descendant (document order).
      const stack: PathHit[] = [hit];
      while (stack.length) {
        const h = stack.pop()!;
        select(step.sel, h.value, h.path, next);
        if (h.value !== null && typeof h.value === "object") {
          const kids = Array.isArray(h.value) ? h.value.map((v, i) => ({ path: childPath(h.path, i), value: v })) : Object.entries(h.value).map(([k, v]) => ({ path: childPath(h.path, k), value: v }));
          for (let k = kids.length - 1; k >= 0; k--) stack.push(kids[k]);
        }
      }
      if (next.length > limit) break;
    }
    current = next.slice(0, limit);
  }
  return current;
}
