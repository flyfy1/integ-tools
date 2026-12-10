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
