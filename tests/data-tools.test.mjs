import test from "node:test";
import assert from "node:assert/strict";
import { parseJsonDoc, formatJsonDoc, jsonPath, jsPath, visibleRows, searchDoc, setOpenAll, openToDepth, JsonSyntaxError } from "../src/dataTools/jsonModel.ts";
import { getJsonPath } from "../src/engines/developer.ts";

const sample = '{"id":12345678901234567890,"name":"Ada","odd key":{"a\'b":[1,{"x]y":true}]},"esc":"\\u00e9\\n","list":[[],{}],"n":null}';

test("JSON formatter keeps numbers and strings verbatim and round-trips", () => {
  const doc = parseJsonDoc(sample);
  const pretty = formatJsonDoc(doc, 2);
  assert.match(pretty, /"id": 12345678901234567890/);
  assert.match(pretty, /"esc": "\\u00e9\\n"/);
  assert.match(pretty, /"list": \[\n {4}\[\],\n {4}\{\}\n {2}\]/);
  assert.deepEqual(JSON.parse(pretty), JSON.parse(sample));
  assert.equal(formatJsonDoc(parseJsonDoc(pretty), 0), sample);
  assert.equal(formatJsonDoc(parseJsonDoc("[1,2]"), "\t"), "[\n\t1,\n\t2\n]");
  assert.equal(formatJsonDoc(parseJsonDoc(' "x" '), 2), '"x"');
});

test("JSON errors report a code and an exact line/column", () => {
  const cases = [
    ['{"a":1,}', "trailing-comma", 1, 7], ["{'a':1}", "single-quote", 1, 2], ["{a:1}", "unquoted-key", 1, 2],
    ["[1 2]", "unexpected", 1, 4], ['{"a":1', "end", 1, 7], ["", "empty", 1, 1], ["[1]x", "extra", 1, 4],
    ['"\\q"', "bad-escape", 1, 2], ["[01]", "bad-number", 1, 3], ['{\n  "a": 1,\n  "b": [1, 2,],\n}', "trailing-comma", 3, 13],
    ['["a\nb"]', "control-char", 1, 4], ["[NaN]", "unexpected", 1, 2],
  ];
  for (const [text, code, line, column] of cases) {
    assert.throws(() => parseJsonDoc(text), error => error instanceof JsonSyntaxError && error.code === code && error.line === line && error.column === column, `${JSON.stringify(text)} → ${code}`);
  }
  // Agrees with the browser parser on validity.
  for (const text of ["1", "-0.5e+3", "[true,false,null]", '{"":{}}', "[1,]", "{,}", "01", "1.", ".5", '"\\u12"']) {
    let native = true; try { JSON.parse(text); } catch { native = false; }
    let ours = true; try { parseJsonDoc(text); } catch { ours = false; }
    assert.equal(ours, native, text);
  }
});

test("deep nesting parses without recursion", () => {
  const depth = 3000, doc = parseJsonDoc("[".repeat(depth) + "]".repeat(depth));
  assert.equal(doc.maxDepth, depth - 1);
  assert.equal(formatJsonDoc(doc, 0).length, depth * 2);
});

test("every node's JSONPath selects exactly that node", () => {
  const doc = parseJsonDoc(sample), value = JSON.parse(sample);
  for (const node of doc.nodes) {
    const path = jsonPath(node), found = getJsonPath(value, path);
    assert.equal(found.length, 1, path);
    if (!node.children && node.type !== "number") assert.deepEqual(found[0], JSON.parse(doc.text.slice(node.start, node.end)), path);
  }
  const paths = doc.nodes.map(n => jsonPath(n));
  assert.ok(paths.includes("$['odd key']['a\\'b'][1]['x]y']"));
  assert.equal(jsPath(doc.nodes.find(n => n.key === "x]y")), 'data["odd key"]["a\'b"][1]["x]y"]');
});

test("tree rows follow open state, levels and search", () => {
  const doc = parseJsonDoc('{"users":[{"name":"Ada","tags":["x"]},{"name":"Lin"}],"meta":{"count":2}}');
  setOpenAll(doc, false);
  assert.deepEqual(visibleRows(doc).map(n => n.key), [null, "users", "meta"]);
  openToDepth(doc, 2);
  assert.deepEqual(visibleRows(doc).map(n => jsonPath(n)), ["$", "$.users", "$.users[0]", "$.users[1]", "$.meta", "$.meta.count"]);
  setOpenAll(doc, true);
  assert.equal(visibleRows(doc).length, doc.nodes.length);
  assert.equal(doc.root.size, doc.nodes.length);
  setOpenAll(doc, false);
  const filter = searchDoc(doc, "lin");
  assert.deepEqual(filter.matches.map(n => jsonPath(n)), ["$.users[1].name"]);
  assert.deepEqual(visibleRows(doc, filter).map(n => jsonPath(n)), ["$", "$.users", "$.users[1]", "$.users[1].name"]);
  // A matched container shows its whole subtree when open.
  const meta = searchDoc(doc, "meta");
  meta.matches[0].open = true;
  assert.deepEqual(visibleRows(doc, meta).map(n => jsonPath(n)), ["$", "$.meta", "$.meta.count"]);
});

test("a 5 MB document parses, expands and searches quickly", () => {
  const text = JSON.stringify({ users: Array.from({ length: 60000 }, (_, i) => ({ id: i, name: `user ${i}`, tags: ["a", "b"], address: { city: "Singapore", zip: String(100000 + i) } })) });
  assert.ok(text.length > 5_000_000);
  const started = performance.now();
  const doc = parseJsonDoc(text);
  setOpenAll(doc, true);
  assert.equal(visibleRows(doc).length, doc.nodes.length);
  assert.equal(searchDoc(doc, "user 59999").matches.length, 1);
  assert.ok(performance.now() - started < 3000, `took ${performance.now() - started} ms`);
});

import { diffText, diffKeys, foldRows, unifiedDiff, wordSegments } from "../src/dataTools/diffModel.ts";
import { runRegex, highlightPieces, regexLiteral } from "../src/dataTools/regexModel.ts";
import { markdownToHtml } from "../src/engines/developer.ts";

test("line diff is a minimal edit script that reconstructs both sides", () => {
  for (let round = 0; round < 300; round++) {
    const make = () => Array.from({ length: Math.floor(Math.random() * 25) }, () => "abcd"[Math.floor(Math.random() * 4)]);
    const a = make(), b = make(), { ops } = diffKeys(a, b);
    assert.equal(ops.filter(o => o.t !== "+").map(o => a[o.a]).join(""), a.join(""));
    assert.equal(ops.filter(o => o.t !== "-").map(o => b[o.b]).join(""), b.join(""));
    for (const o of ops) if (o.t === "=") assert.equal(a[o.a], b[o.b]);
  }
  // Duplicates and reordering are real changes (a set difference would miss them).
  const moved = diffText("a\nb\na", "a\na\nb");
  assert.equal(moved.added + moved.removed, 2);
  assert.equal(diffText("x\nx", "x").removed, 1);
});

test("diff options, word segments, folding and unified patch", () => {
  assert.equal(diffText("a  b\nX", "a b\nx", { ignoreWhitespace: true, ignoreCase: true }).identical, true);
  assert.equal(diffText("a  b", "a b").identical, false);
  assert.deepEqual(wordSegments("version: 1.4.0", "version: 1.4.1")[1].filter(s => s.changed).map(s => s.text), ["1"]);
  assert.deepEqual(wordSegments("我喜欢苹果", "我喜欢香蕉")[0], [{ text: "我喜欢", changed: false }, { text: "苹果", changed: true }]);
  const a = Array.from({ length: 40 }, (_, i) => `line ${i}`), b = [...a]; b[20] = "changed";
  const result = diffText(a.join("\n"), b.join("\n"));
  const folded = foldRows(result.rows);
  assert.deepEqual(folded.filter(r => r.kind === "fold").map(r => r.count), [17, 16]);
  assert.equal(unifiedDiff(result), ["--- a", "+++ b", "@@ -18,7 +18,7 @@", " line 17", " line 18", " line 19", "-line 20", "+changed", " line 21", " line 22", " line 23"].join("\n"));
  assert.match(unifiedDiff(diffText("", "new")), /@@ -0,0 \+1,1 @@\n\+new/);
});

test("regex runner reports matches, groups, replacements and errors", () => {
  const run = runRegex({ pattern: "(?<y>\\d{4})-(\\d{2})", flags: "g", text: "2026-12 and 2027-01", replace: "$2/$<y>" });
  assert.equal(run.ok, true);
  assert.deepEqual(run.matches.map(m => [m.index, m.text, m.groups, m.named]), [[0, "2026-12", ["2026", "12"], { y: "2026" }], [12, "2027-01", ["2027", "01"], { y: "2027" }]]);
  assert.equal(run.replaced, "12/2026 and 01/2027");
  assert.equal(runRegex({ pattern: "x*", flags: "g", text: "ab", replace: null }).matches.length, 3);
  assert.equal(runRegex({ pattern: "", flags: "gu", text: "😀a", replace: null }).matches.length, 3);
  assert.equal(runRegex({ pattern: "a", flags: "", text: "aaa", replace: null }).matches.length, 1);
  assert.equal(runRegex({ pattern: "(", flags: "g", text: "", replace: null }).ok, false);
  assert.deepEqual(highlightPieces("a1b22", runRegex({ pattern: "\\d+", flags: "g", text: "a1b22", replace: null }).matches), [{ text: "a", match: -1 }, { text: "1", match: 0 }, { text: "b", match: -1 }, { text: "22", match: 1 }]);
  assert.equal(regexLiteral("a/b\\/c", "gi"), "/a\\/b\\/c/gi");
  // The worker receives the stringified function; it must not depend on module scope.
  assert.equal(new Function(`return ${runRegex.toString()}`)()({ pattern: "b", flags: "g", text: "abc", replace: null }).matches[0].index, 1);
});

test("markdown renders GitHub-style blocks and stays escaped", () => {
  const html = markdownToHtml("# T\n\n- [x] done\n- [ ] todo\n\n3. c\n4. d\n\n> q\n\n| A | B |\n|:--|--:|\n| 1 | 2 |\n\n```js\nconst a = \"<x>\";\n```\n---\n<script>x</script> [bad](javascript:alert(1)) ~~old~~ snake_case_name");
  assert.match(html, /<h1>T<\/h1>/);
  assert.match(html, /<li class="task"><input type="checkbox" disabled checked> done<\/li>/);
  assert.match(html, /<ol start="3">/);
  assert.match(html, /<blockquote>\n<p>q<\/p>\n<\/blockquote>/);
  assert.match(html, /<th style="text-align:left">A<\/th><th style="text-align:right">B<\/th>/);
  assert.match(html, /<pre><code class="language-js">const a = &quot;&lt;x&gt;&quot;;<\/code><\/pre>/);
  assert.match(html, /<hr>/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /href="javascript/);
  assert.match(html, /<del>old<\/del> snake_case_name/);
});

import { parsePlain, toYaml, toCsvTable, csvText, inferTypeScript, inspectJsonLines, queryJsonPath } from "../src/dataTools/jsonConvert.ts";

test("YAML output is idiomatic, quotes ambiguous scalars and keeps big numbers", () => {
  const yamlText = toYaml(parsePlain('{"id":12345678901234567890,"on":"yes","port":"8080","empty":{},"list":[],"note":"a\\nb","items":[{"sku":"A","tags":["x"]}],"m":[[1,2]],"k:ey":"v #1"}'));
  assert.equal(yamlText, ['id: 12345678901234567890', '"on": "yes"', 'port: "8080"', "empty: {}", "list: []", "note: |-", "  a", "  b", "items:", "- sku: A", "  tags:", "  - x", "m:", "- - 1", "  - 2", '"k:ey": "v #1"'].join("\n"));
});

test("CSV flattens nested objects, unions keys, finds wrapped arrays and quotes minimally", () => {
  const table = toCsvTable(parsePlain('{"data":[{"id":1,"user":{"name":"Ada, L"},"tags":["a"]},{"id":2,"note":"say \\"hi\\""}]}'));
  assert.equal(table.source, "$.data");
  assert.deepEqual(table.headers, ["id", "user.name", "tags", "note"]);
  assert.equal(csvText(table), 'id,user.name,tags,note\r\n1,"Ada, L","[""a""]",\r\n2,,,"say ""hi"""');
  assert.equal(csvText(table, ";").split("\r\n")[1], '1;Ada, L;"[""a""]";');
  assert.deepEqual(toCsvTable(parsePlain('[{"a":{"b":1}}]'), { flatten: false }).rows, [['{"b":1}']]);
});

test("TypeScript inference names nested types and marks keys missing from some items optional", () => {
  const ts = inferTypeScript(parsePlain('{"id":1,"projects":[{"id":7,"due":"x"},{"id":9,"due":null,"archived":true}],"tags":[],"meta":{}}'), "Api", { style: "interface" });
  assert.match(ts, /export interface Api \{\n {2}id: number;\n {2}projects: Project\[\];\n {2}tags: unknown\[\];\n {2}meta: Record<string, unknown>;\n\}/);
  assert.match(ts, /export interface Project \{\n {2}id: number;\n {2}due: string \| null;\n {2}archived\?: boolean;\n\}/);
  assert.equal(inferTypeScript(parsePlain('[1,"a"]'), "Rows"), "export type Rows = (string | number)[];\n");
  assert.match(inferTypeScript(parsePlain('{"id":1}'), "User"), /^export type User = \{\n {2}id: number;\n\};/);
});

test("JSONL inspection reports every bad line with a column and key coverage", () => {
  const report = inspectJsonLines('{"a":1}\n\n{"a":2,"b":3}\n{bad}\n[1');
  assert.deepEqual([report.valid, report.invalid, report.blank], [2, 2, 1]);
  assert.deepEqual(report.lines.filter(l => l.status === "error").map(l => [l.line, l.error.code, l.error.column]), [[4, "unquoted-key", 2], [5, "end", 3]]);
  assert.deepEqual(report.keyCounts, [["a", 2], ["b", 1]]);
});

test("JSONPath supports descendants, filters, slices, unions and returns normalized paths", () => {
  const store = JSON.parse('{"store":{"book":[{"title":"A","price":8},{"title":"B","price":12},{"title":"C","price":5,"isbn":"1"}],"bike":{"price":19}}}');
  const q = path => queryJsonPath(store, path).map(h => [h.path, h.value]);
  assert.deepEqual(q("$..price").map(x => x[1]), [8, 12, 5, 19]);
  assert.deepEqual(q("$.store.book[?(@.price < 10)].title"), [["$.store.book[0].title", "A"], ["$.store.book[2].title", "C"]]);
  assert.deepEqual(q("$.store.book[?(@.title == 'B' || @.isbn)].price").map(x => x[1]), [12, 5]);
  assert.deepEqual(q("$.store.book[-1:].title"), [["$.store.book[2].title", "C"]]);
  assert.deepEqual(q("$.store.book[0,2].title").map(x => x[1]), ["A", "C"]);
  assert.deepEqual(q("$['store']['bike'].price"), [["$.store.bike.price", 19]]);
  assert.deepEqual(q("$.store.book[::-1].title").map(x => x[1]), ["C", "B", "A"]);
  assert.throws(() => queryJsonPath(store, "store.book"), /must start with \$/);
});
