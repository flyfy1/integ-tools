/**
 * Line diff (Myers) with optional whitespace/case normalisation, word-level
 * highlights for changed line pairs, folding of unchanged runs and unified patch
 * output. Pure TypeScript.
 */

export type DiffOptions = { ignoreWhitespace?: boolean; ignoreCase?: boolean };
export type Seg = { text: string; changed: boolean };
export type Side = { no: number; text: string; segs?: Seg[] };
export type DiffRow =
  | { kind: "equal"; left: Side; right: Side }
  | { kind: "change"; left?: Side; right?: Side }
  | { kind: "fold"; id: number; count: number; rows: DiffRow[] };
export type DiffResult = { rows: DiffRow[]; added: number; removed: number; unchanged: number; identical: boolean; approximate: boolean };

type Op = { t: "=" | "-" | "+"; a: number; b: number };
const MAX_D = 2000;

/** Myers shortest edit script over two sequences of comparable keys. */
export function diffKeys(a: readonly unknown[], b: readonly unknown[]): { ops: Op[]; approximate: boolean } {
  // Common prefix / suffix are cheap and shrink the search.
  let pre = 0; while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0; while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  const A = a.slice(pre, a.length - suf), B = b.slice(pre, b.length - suf);
  const n = A.length, m = B.length, ops: Op[] = [];
  for (let i = 0; i < pre; i++) ops.push({ t: "=", a: i, b: i });
  let approximate = false;
  const middle: Op[] = [];
  if (n === 0) for (let j = 0; j < m; j++) middle.push({ t: "+", a: pre, b: pre + j });
  else if (m === 0) for (let i = 0; i < n; i++) middle.push({ t: "-", a: pre + i, b: pre });
  else {
    const max = n + m, off = max + 1, trace: Int32Array[] = [];
    const v = new Int32Array(2 * max + 3);
    let found = -1;
    for (let d = 0; d <= Math.min(max, MAX_D) && found < 0; d++) {
      trace.push(v.slice(off - d - 1, off + d + 2));
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
        let y = x - k;
        while (x < n && y < m && A[x] === B[y]) { x++; y++; }
        v[off + k] = x;
        if (x >= n && y >= m) { found = d; break; }
      }
    }
    if (found < 0) {
      approximate = true; // too different: show the middle as a block replacement
      for (let i = 0; i < n; i++) middle.push({ t: "-", a: pre + i, b: pre });
      for (let j = 0; j < m; j++) middle.push({ t: "+", a: pre + n, b: pre + j });
    } else {
      let x = n, y = m;
      const back: Op[] = [];
      for (let d = found; d > 0; d--) {
        const vd = trace[d], at = (k: number) => vd[k + d + 1];
        const k = x - y;
        const prevK = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1;
        const prevX = at(prevK), prevY = prevX - prevK;
        while (x > prevX && y > prevY) { x--; y--; back.push({ t: "=", a: pre + x, b: pre + y }); }
        if (x === prevX) { y--; back.push({ t: "+", a: pre + x, b: pre + y }); } else { x--; back.push({ t: "-", a: pre + x, b: pre + y }); }
      }
      while (x > 0 && y > 0) { x--; y--; back.push({ t: "=", a: pre + x, b: pre + y }); }
      middle.push(...back.reverse());
    }
  }
  ops.push(...middle);
  for (let i = 0; i < suf; i++) ops.push({ t: "=", a: a.length - suf + i, b: b.length - suf + i });
  return { ops, approximate };
}

const normalise = (line: string, o: DiffOptions) => {
  let s = line;
  if (o.ignoreWhitespace) s = s.trim().replace(/\s+/g, " ");
  if (o.ignoreCase) s = s.toLowerCase();
  return s;
};
const splitLines = (text: string) => text === "" ? [] : text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");

/** Words, spaces and punctuation; CJK characters are single tokens. */
export const tokenize = (line: string) => line.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]|[\p{L}\p{N}_]+|\s+|[^\s\p{L}\p{N}_]/gu) || [];

export function wordSegments(left: string, right: string, o: DiffOptions = {}): [Seg[], Seg[]] {
  const a = tokenize(left), b = tokenize(right);
  if (a.length * b.length > 250_000) return [[{ text: left, changed: true }], [{ text: right, changed: true }]];
  const { ops } = diffKeys(a.map(x => normalise(x, o)), b.map(x => normalise(x, o)));
  const L: Seg[] = [], R: Seg[] = [];
  const push = (list: Seg[], text: string, changed: boolean) => { const last = list[list.length - 1]; if (last && last.changed === changed) last.text += text; else list.push({ text, changed }); };
  for (const op of ops) {
    if (op.t === "=") { push(L, a[op.a], false); push(R, b[op.b], false); }
    else if (op.t === "-") push(L, a[op.a], true);
    else push(R, b[op.b], true);
  }
  return [L, R];
}

export function diffText(left: string, right: string, o: DiffOptions = {}): DiffResult {
  const a = splitLines(left), b = splitLines(right);
  const { ops, approximate } = diffKeys(a.map(x => normalise(x, o)), b.map(x => normalise(x, o)));
  const rows: DiffRow[] = [];
  let added = 0, removed = 0, unchanged = 0;
  for (let i = 0; i < ops.length;) {
    if (ops[i].t === "=") { const op = ops[i++]; unchanged++; rows.push({ kind: "equal", left: { no: op.a + 1, text: a[op.a] }, right: { no: op.b + 1, text: b[op.b] } }); continue; }
    const dels: number[] = [], adds: number[] = [];
    while (i < ops.length && ops[i].t !== "=") { const op = ops[i++]; if (op.t === "-") dels.push(op.a); else adds.push(op.b); }
    removed += dels.length; added += adds.length;
    for (let k = 0; k < Math.max(dels.length, adds.length); k++) {
      const l = dels[k], r = adds[k];
      const row: DiffRow = { kind: "change", left: l === undefined ? undefined : { no: l + 1, text: a[l] }, right: r === undefined ? undefined : { no: r + 1, text: b[r] } };
      if (row.left && row.right) [row.left.segs, row.right.segs] = wordSegments(row.left.text, row.right.text, o);
      rows.push(row);
    }
  }
  return { rows, added, removed, unchanged, identical: added === 0 && removed === 0, approximate };
}

/** Replaces long unchanged runs with fold rows, keeping `context` lines around changes. */
export function foldRows(rows: DiffRow[], context = 3): DiffRow[] {
  const out: DiffRow[] = [];
  let id = 0;
  for (let i = 0; i < rows.length;) {
    if (rows[i].kind !== "equal") { out.push(rows[i++]); continue; }
    let j = i; while (j < rows.length && rows[j].kind === "equal") j++;
    const head = i === 0 ? 0 : context, tail = j === rows.length ? 0 : context;
    if (j - i > head + tail + 1) {
      out.push(...rows.slice(i, i + head));
      out.push({ kind: "fold", id: id++, count: j - i - head - tail, rows: rows.slice(i + head, j - tail) });
      out.push(...rows.slice(j - tail, j));
    } else out.push(...rows.slice(i, j));
    i = j;
  }
  return out;
}

/** Unified diff (patch) text with `context` lines per hunk. */
export function unifiedDiff(result: DiffResult, nameA = "a", nameB = "b", context = 3): string {
  const lines: string[] = [`--- ${nameA}`, `+++ ${nameB}`];
  const flat = result.rows.flatMap(r => r.kind === "fold" ? r.rows : [r]);
  // Expand change rows into removed-then-added lines, keep equals.
  type L = { t: " " | "-" | "+"; text: string; a: number; b: number };
  const seq: L[] = [];
  let aNo = 1, bNo = 1;
  for (let i = 0; i < flat.length;) {
    const r = flat[i];
    if (r.kind === "equal") { seq.push({ t: " ", text: r.left.text, a: aNo++, b: bNo++ }); i++; continue; }
    const block: DiffRow[] = []; while (i < flat.length && flat[i].kind === "change") block.push(flat[i++]);
    for (const c of block) if (c.kind === "change" && c.left) seq.push({ t: "-", text: c.left.text, a: aNo++, b: bNo });
    for (const c of block) if (c.kind === "change" && c.right) seq.push({ t: "+", text: c.right.text, a: aNo, b: bNo++ });
  }
  for (let i = 0; i < seq.length;) {
    if (seq[i].t === " ") { i++; continue; }
    let start = Math.max(0, i - context), end = i;
    // Extend the hunk while the next change is within 2*context lines.
    for (;;) {
      while (end < seq.length && seq[end].t !== " ") end++;
      let gap = end; while (gap < seq.length && seq[gap].t === " " && gap - end < 2 * context + 1) gap++;
      if (gap < seq.length && seq[gap].t !== " " && gap - end <= 2 * context) { end = gap; continue; }
      end = Math.min(seq.length, end + context); break;
    }
    const hunk = seq.slice(start, end);
    const aStart = hunk[0].a, bStart = hunk[0].b;
    const aCount = hunk.filter(l => l.t !== "+").length, bCount = hunk.filter(l => l.t !== "-").length;
    lines.push(`@@ -${aCount ? aStart : aStart - 1},${aCount} +${bCount ? bStart : bStart - 1},${bCount} @@`, ...hunk.map(l => l.t + l.text));
    i = end; start = end;
  }
  return lines.join("\n");
}
