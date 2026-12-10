// Unit tests for the pure logic behind the polished encoding/web/network tools (src/devkit).
import test from "node:test";
import assert from "node:assert/strict";
import * as enc from "../src/devkit/encoding.ts";

import { readFileSync } from "node:fs";
import { liveKinds } from "../src/devkit/kinds.ts";

test("liveKinds matches the registered polished tools", () => {
  const source = readFileSync(new URL("../src/devkit/index.tsx", import.meta.url), "utf8");
  const registered = [...source.slice(source.indexOf("polishedTools")).matchAll(/^\s+"?([a-z0-9-]+)"?: [A-Z]\w+,$/gm)].map(m => m[1]);
  assert.deepEqual(registered.sort(), [...liveKinds].sort());
});

const text = s =>new TextEncoder().encode(s);
const str = b => new TextDecoder().decode(b);

test("base64: standard, URL-safe, tolerant decoding and detection", () => {
  assert.equal(enc.base64Encode(text("Hello, 世界!")), Buffer.from("Hello, 世界!").toString("base64"));
  for (const s of ["", "f", "fo", "foo", "foob", "fooba", "foobar"]) assert.equal(enc.base64Encode(text(s)), Buffer.from(s).toString("base64"));
  const bytes = new Uint8Array([251, 255, 191, 0, 1]);
  assert.equal(enc.base64Encode(bytes, true), Buffer.from(bytes).toString("base64url"));
  assert.deepEqual([...enc.base64Decode("+/+/AAE=")], [251, 255, 191, 0, 1]);
  assert.deepEqual([...enc.base64Decode("-_-_AAE")], [251, 255, 191, 0, 1]);
  assert.equal(str(enc.base64Decode("SGVs\nbG8=")), "Hello");
  assert.throws(() => enc.base64Decode("abc$"), /not Base64/);
  assert.throws(() => enc.base64Decode("abcde"), /length/);
  assert.equal(enc.looksLikeBase64("SGVsbG8sIHdvcmxkIQ=="), true);
  assert.equal(enc.looksLikeBase64("Hello, 世界!"), false);
  assert.equal(enc.looksLikeBase64("password"), false);
});

test("base32: RFC 4648 vectors, unpadded output and authenticator-style keys", () => {
  const vectors = { "": "", f: "MY======", fo: "MZXQ====", foo: "MZXW6===", foob: "MZXW6YQ=", fooba: "MZXW6YTB", foobar: "MZXW6YTBOI======" };
  for (const [plain, coded] of Object.entries(vectors)) { assert.equal(enc.base32EncodeBytes(text(plain)), coded); assert.equal(str(enc.base32DecodeBytes(coded)), plain); }
  assert.equal(enc.base32EncodeBytes(text("foobar"), false), "MZXW6YTBOI");
  assert.equal(str(enc.base32DecodeBytes("mzxw 6ytb-oi")), "foobar");
  assert.equal(enc.toHex(enc.base32DecodeBytes("JBSWY3DPEHPK3PXP")), "48656c6c6f21deadbeef");
  assert.throws(() => enc.base32DecodeBytes("ABC1"), /not a Base32 character/);
  assert.equal(enc.looksLikeBase32("JBSW Y3DP EHPK 3PXP"), true);
});

test("binary/hex bytes round-trip with any separators", () => {
  const bytes = text("Hi 世");
  for (const format of ["binary", "hex", "decimal", "octal"]) assert.equal(str(enc.bytesFrom(enc.bytesTo(bytes, format), format)), "Hi 世");
  assert.equal(str(enc.bytesFrom("0100100001101001", "binary")), "Hi");
  assert.equal(str(enc.bytesFrom("48,69", "hex")), "Hi");
  assert.throws(() => enc.bytesFrom("0100100", "binary"), /8-bit/);
  assert.throws(() => enc.bytesFrom("300", "decimal"), /not a valid decimal byte/);
  assert.deepEqual(enc.charBytes("世").map(x => [x.code, enc.toHex(x.bytes)]), [["U+4E16", "e4b896"]]);
});

test("data URIs: build shortest, parse both encodings", () => {
  assert.equal(enc.buildDataUri(text("Hello, world!"), "text/plain"), "data:text/plain,Hello%2C%20world!");
  assert.match(enc.buildDataUri(new Uint8Array([137, 80, 78, 71]), "image/png"), /^data:image\/png;base64,iVBORw==$/);
  const svg = enc.buildDataUri(text('<svg xmlns="http://www.w3.org/2000/svg"/>'), "image/svg+xml");
  assert.ok(svg.startsWith("data:image/svg+xml,"));
  const parsed = enc.parseDataUri("data:image/png;base64,iVBORw==");
  assert.equal(parsed.mime, "image/png"); assert.equal(parsed.base64, true); assert.equal(parsed.bytes.length, 4);
  assert.equal(str(enc.parseDataUri("data:,Hello%2C%20World").bytes), "Hello, World");
  assert.equal(enc.parseDataUri("data:,x").mime, "text/plain");
  assert.throws(() => enc.parseDataUri("hello"), /data:/);
});

test("URL encode modes, decoding and query editing", () => {
  assert.equal(enc.urlEncode("a b&c/d", "component"), "a%20b%26c%2Fd");
  assert.equal(enc.urlEncode("https://x.dev/a b?q=1&r=é", "uri"), "https://x.dev/a%20b?q=1&r=%C3%A9");
  assert.equal(enc.urlEncode("a b!(c)", "form"), "a+b%21%28c%29");
  assert.equal(enc.urlDecode("a+b%20c", true), "a b c");
  assert.equal(enc.urlDecode("a+b", false), "a+b");
  assert.throws(() => enc.urlDecode("%E0%A4%A", false), /Malformed/);
  assert.equal(enc.stillEncoded(enc.urlDecode("%2520", false)), true);
  const p = enc.parseUrlParts("https://example.com:8080/p/a?utm_source=news&tag=a&tag=b+c&empty#top");
  assert.deepEqual([p.protocol, p.host, p.port, p.path, p.hash], ["https:", "example.com", "8080", "/p/a", "top"]);
  assert.deepEqual(p.params, [{ key: "utm_source", value: "news" }, { key: "tag", value: "a" }, { key: "tag", value: "b c" }, { key: "empty", value: "" }]);
  assert.deepEqual(enc.parseUrlParts("?a=1&b=2").params.map(x => x.key), ["a", "b"]);
  assert.equal(enc.buildUrl(p.base, [{ key: "q", value: "a b" }, { key: "", value: "" }], p.hash), "https://example.com:8080/p/a?q=a%20b#top");
});
