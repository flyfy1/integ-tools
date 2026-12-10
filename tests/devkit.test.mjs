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

import * as sec from "../src/devkit/security.ts";
import { createHmac, createHash, generateKeyPairSync, createSign } from "node:crypto";

test("hashes: MD5 vectors and WebCrypto digests/HMAC", async () => {
  assert.equal(sec.md5(text("")), "d41d8cd98f00b204e9800998ecf8427e");
  assert.equal(sec.md5(text("The quick brown fox jumps over the lazy dog")), "9e107d9d372bb6826bd81d3542a419d6");
  const long = text("a".repeat(1000));
  assert.equal(sec.md5(long), createHash("md5").update("a".repeat(1000)).digest("hex"));
  for (const name of ["SHA-1", "SHA-256", "SHA-384", "SHA-512"]) {
    const node = name.replace("-", "").toLowerCase();
    assert.equal(enc.toHex(await sec.hashBytes(name, text("abc"))), createHash(node).update("abc").digest("hex"));
    assert.equal(enc.toHex(await sec.hashBytes(name, text("abc"), text("key"))), createHmac(node, "key").update("abc").digest("hex"));
  }
  await assert.rejects(sec.hashBytes("MD5", text("x"), text("k")), /HMAC-MD5/);
  assert.equal(sec.normaliseDigest("SHA256: AB CD"), "abcd");
  assert.equal(sec.normaliseDigest("q80="), "abcd");
});

const b64url = s => Buffer.from(s).toString("base64url");
test("JWT: decode, expiry status, HS256 and RS256/ES256 verification", async () => {
  const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" })), body = b64url(JSON.stringify({ sub: "1", exp: 2000, nbf: 1000 }));
  const sig = createHmac("sha256", "secret").update(`${head}.${body}`).digest("base64url");
  const token = `${head}.${body}.${sig}`;
  const d = sec.decodeJwt(`Bearer ${token}`);
  assert.equal(d.header.alg, "HS256"); assert.equal(d.payload.sub, "1"); assert.equal(d.signatureBytes, 32);
  assert.deepEqual(sec.jwtStatus(d.payload, 500), { state: "not-yet", seconds: 500 });
  assert.deepEqual(sec.jwtStatus(d.payload, 1500), { state: "valid", seconds: 500 });
  assert.deepEqual(sec.jwtStatus(d.payload, 2600), { state: "expired", seconds: 600 });
  assert.equal(await sec.verifyJwt(token, "secret"), true);
  assert.equal(await sec.verifyJwt(token, "wrong"), false);
  assert.equal(await sec.verifyJwt(token, Buffer.from("secret").toString("base64"), true), true);
  assert.throws(() => sec.decodeJwt("a.b"), /3 dot-separated parts/);
  assert.throws(() => sec.decodeJwt("a.b.c.d.e"), /JWE/);
  assert.throws(() => sec.decodeJwt(`${head}.bm90IGpzb24.${sig}`), /payload is not valid JSON/);
  for (const [alg, type, opts, sign] of [["RS256", "rsa", { modulusLength: 2048 }, {}], ["ES256", "ec", { namedCurve: "P-256" }, { dsaEncoding: "ieee-p1363" }]]) {
    const { publicKey, privateKey } = generateKeyPairSync(type, opts);
    const h = b64url(JSON.stringify({ alg })), p = b64url(JSON.stringify({ sub: "x" }));
    const s = createSign("SHA256").update(`${h}.${p}`).sign({ key: privateKey, ...sign }).toString("base64url");
    const pem = publicKey.export({ type: "spki", format: "pem" });
    assert.equal(await sec.verifyJwt(`${h}.${p}.${s}`, pem), true, alg);
    assert.equal(await sec.verifyJwt(`${h}.${p}.${s}`, JSON.stringify(publicKey.export({ format: "jwk" }))), true, `${alg} jwk`);
    assert.equal(await sec.verifyJwt(`${h}.${b64url('{"sub":"y"}')}.${s}`, pem), false, `${alg} tampered`);
  }
  await assert.rejects(sec.verifyJwt(`${b64url('{"alg":"none"}')}.${body}.`, "x"), /none/);
});

test("passwords: unbiased sampling, every chosen set present, entropy", () => {
  let calls = 0;
  const fake = () => new Uint32Array([calls++ === 0 ? 0xffffffff : 5]);
  assert.equal(sec.randomInt(10, fake), 5, "values above the rejection limit are re-drawn");
  const opts = { length: 12, upper: true, lower: true, digits: true, symbols: true, avoidAmbiguous: true };
  for (let i = 0; i < 50; i++) {
    const p = sec.generatePassword(opts);
    assert.equal(p.length, 12);
    assert.match(p, /[A-Z]/); assert.match(p, /[a-z]/); assert.match(p, /\d/); assert.match(p, /[^A-Za-z0-9]/);
    assert.doesNotMatch(p, /[Il1O0o|]/);
  }
  assert.throws(() => sec.generatePassword({ ...opts, upper: false, lower: false, digits: false, symbols: false }), /at least one/);
  assert.equal(Math.round(sec.entropyBits(20, 64)), 120);
  assert.equal(sec.strength(30), "weak"); assert.equal(sec.strength(130), "excellent");
});

test("UUIDs: v4/v7 layout, formatting and inspection", () => {
  const v4 = sec.uuidV4(new Uint8Array(16).fill(255));
  assert.equal(v4, "ffffffff-ffff-4fff-bfff-ffffffffffff");
  const v7 = sec.uuidV7(1700000000000, new Uint8Array(10));
  assert.equal(v7, "018bcfe5-6800-7000-8000-000000000000");
  const info = sec.inspectUuid(`{${v7.toUpperCase()}}`);
  assert.equal(info.version, 7); assert.equal(info.timestamp, 1700000000000); assert.equal(info.variant, "RFC 9562");
  assert.equal(sec.inspectUuid("c232ab00-9414-11ec-b3c8-9f6bdeced846").timestamp, Date.UTC(2022, 1, 22, 19, 22, 22));
  assert.equal(sec.inspectUuid("00000000-0000-0000-0000-000000000000").nil, true);
  assert.throws(() => sec.inspectUuid("not-a-uuid"), /32 hex digits/);
  assert.equal(sec.formatUuid(v7, { upper: true, hyphens: false, braces: true }), "{018BCFE5680070008000000000000000}");
});

import * as time from "../src/devkit/time.ts";

test("timestamps: unit detection, dates and relative time", () => {
  assert.deepEqual(time.parseTimeInput("1700000000"), { ms: 1700000000000, unit: "seconds" });
  assert.deepEqual(time.parseTimeInput("1700000000123"), { ms: 1700000000123, unit: "milliseconds" });
  assert.equal(time.parseTimeInput("1700000000123456").unit, "microseconds");
  assert.equal(time.parseTimeInput("1700000000123456789").ms, 1700000000123.4568);
  assert.equal(time.parseTimeInput("1,700,000,000").ms, 1700000000000);
  assert.deepEqual(time.parseTimeInput("2023-11-14T22:13:20Z"), { ms: 1700000000000, unit: "date" });
  assert.throws(() => time.parseTimeInput("next tuesday"), /Not a recognised/);
  assert.equal(time.relativeTime(0, 3 * 86400000, "en"), "3 days ago");
  assert.equal(time.relativeTime(7200000, 0, "en"), "in 2 hours");
  assert.equal(time.shortDuration(3725), "1 h 2 min");
  assert.equal(time.shortDuration(3725, true), "1 小时 2 分钟");
});

test("time zones: offsets with DST, wall time round-trip, day shift", () => {
  const summer = Date.UTC(2026, 6, 1, 12), winter = Date.UTC(2026, 0, 1, 12);
  assert.equal(time.zoneOffset(summer, "America/New_York"), -240);
  assert.equal(time.zoneOffset(winter, "America/New_York"), -300);
  assert.equal(time.zoneOffset(winter, "Asia/Kolkata"), 330);
  assert.equal(time.wallTimeToUtc("2026-07-01T09:00", "Europe/London"), Date.UTC(2026, 6, 1, 8));
  assert.equal(time.utcToWallTime(Date.UTC(2026, 6, 1, 8), "Asia/Tokyo"), "2026-07-01T17:00");
  assert.equal(time.dayShift(Date.UTC(2026, 6, 1, 20), "America/New_York", "Asia/Tokyo"), 1);
  assert.equal(time.formatOffset(330), "UTC+05:30");
  assert.equal(time.formatOffset(-240), "UTC−04:00");
});

test("cron: parsing, errors per field, descriptions and next runs", () => {
  const c = time.parseCron("*/15 9-17 * JAN,jul MON-FRI");
  assert.deepEqual(c.fields[0].values, [0, 15, 30, 45]);
  assert.deepEqual(c.fields[3].values, [1, 7]);
  assert.deepEqual(c.fields[4].values, [1, 2, 3, 4, 5]);
  assert.deepEqual(time.parseCron("0 0 * * 7").fields[4].values, [0]);
  assert.equal(time.parseCron("@daily").macro, "@daily");
  for (const [expr, field] of [["60 * * * *", 0], ["* 24 * * *", 1], ["* * 0 * *", 2], ["* * * 13 *", 3], ["* * * * 8", 4], ["5-1 * * * *", 0], ["*/0 * * * *", 0]]) {
    assert.throws(() => time.parseCron(expr), e => e.field === field, expr);
  }
  assert.throws(() => time.parseCron("* * *"), /5 fields/);
  assert.throws(() => time.parseCron("0 0 * * * *"), /6 fields/);
  assert.equal(time.describeCron(time.parseCron("0 9 * * 1-5")), "At 09:00 on Monday through Friday.");
  assert.equal(time.describeCron(time.parseCron("*/15 * * * *")), "At every 15th minute.");
  assert.equal(time.describeCron(time.parseCron("0 0 13 * 5")), "At 00:00 on day-of-month 13 or on Friday.");
  assert.equal(time.describeCron(time.parseCron("0 9 * * 1-5"), true), "周一到周五 09:00 执行。");
  assert.equal(time.describeCron(time.parseCron("*/15 * * * *"), true), "每 15 分钟执行。");
  const runs = time.nextRuns(time.parseCron("30 9 * * 1-5"), new Date(2026, 11, 11, 10, 0), 3); // Fri 11 Dec 2026, 10:00 local
  assert.deepEqual(runs.map(d => [d.getDate(), d.getDay(), d.getHours(), d.getMinutes()]), [[14, 1, 9, 30], [15, 2, 9, 30], [16, 3, 9, 30]]);
  const either = time.nextRuns(time.parseCron("0 0 13 * 5"), new Date(2026, 11, 10, 12), 3).map(d => d.getDate());
  assert.deepEqual(either, [11, 13, 18], "day-of-month OR day-of-week when both are restricted");
  const both = time.nextRuns(time.parseCron("0 0 */2 * 1"), new Date(2026, 11, 1), 2).map(d => [d.getDate(), d.getDay()]);
  assert.ok(both.every(([date, day]) => date % 2 === 1 && day === 1), "a * field means both must match");
  assert.equal(time.nextRuns(time.parseCron("0 0 30 2 *"), new Date(2026, 0, 1), 1).length, 0);
});

import * as web from "../src/devkit/web.ts";

test("curl: shell quoting and the flags people paste", () => {
  assert.deepEqual(web.shellTokens(`curl 'a b' "c \\"d\\"" $'e\\nf' g\\ h \\\n -X`), ["curl", "a b", 'c "d"', "e\nf", "g h", "-X"]);
  const r = web.parseCurl(`curl 'https://api.x.dev/u' -H 'Authorization: Bearer T' -H 'content-type: application/json' --data-raw '{"a":1}' --compressed -sSL`);
  assert.equal(r.method, "POST"); assert.equal(r.url, "https://api.x.dev/u"); assert.deepEqual(r.json, { a: 1 });
  assert.deepEqual(r.headers, [["Authorization", "Bearer T"], ["content-type", "application/json"]]);
  const code = web.curlToFetch(r);
  assert.match(code, /await fetch\("https:\/\/api\.x\.dev\/u", \{\n  method: "POST",/);
  assert.match(code, /body: JSON\.stringify\(\{\n    "a": 1\n  \}\)/);
  assert.match(code, /response\.json\(\)/);
  const auth = web.parseCurl("curl -u ada:pw -XPUT example.com/x -d a=1 -d b=2");
  assert.equal(auth.method, "PUT"); assert.equal(auth.url, "http://example.com/x"); assert.equal(auth.body, "a=1&b=2");
  assert.deepEqual(auth.headers.find(([n]) => n === "Authorization"), ["Authorization", `Basic ${Buffer.from("ada:pw").toString("base64")}`]);
  assert.equal(auth.headers.find(([n]) => n === "Content-Type")[1], "application/x-www-form-urlencoded");
  const json = web.parseCurl(`curl --json '{"x":true}' https://h.dev`);
  assert.equal(json.method, "POST"); assert.deepEqual(json.json, { x: true });
  const get = web.parseCurl("curl -G https://h.dev/s --data-urlencode 'q=a b' -d n=1");
  assert.equal(get.method, "GET"); assert.equal(get.url, "https://h.dev/s?q=a%20b&n=1");
  const form = web.parseCurl("curl -F 'file=@photo.jpg' -F name=Ada https://h.dev/up -k -b 'sid=1' -A 'Bot/1'");
  assert.deepEqual(form.form, [["file", "photo.jpg", true], ["name", "Ada", false]]);
  assert.ok(form.notes.includes("insecure"));
  assert.match(web.curlToFetch(form), /new FormData\(\)[\s\S]*form\.append\("file", fileInput\.files\[0\]\)[\s\S]*body: form/);
  assert.match(web.curlToFetch(web.parseCurl("curl -I https://h.dev"), "then"), /method: "HEAD"[\s\S]*\.then\(response =>/);
  assert.throws(() => web.parseCurl("wget x"), /start with curl/);
  assert.throws(() => web.parseCurl("curl -H 'x: y'"), /No URL/);
  assert.throws(() => web.parseCurl("curl 'oops"), /Unclosed/);
});

test("headers, status codes, MIME and User-Agent lookups", () => {
  const h = web.parseHeaders("HTTP/2 200\ncontent-type: text/html; charset=utf-8\nset-cookie: a=1; Secure; HttpOnly\nx-long: one\n  two");
  assert.equal(h.startLine.status, 200); assert.equal(h.headers.length, 3); assert.equal(h.headers[2].value, "one two");
  assert.deepEqual(web.directives("Set-Cookie", "a=1; Secure; HttpOnly"), ["a=1", "Secure", "HttpOnly"]);
  assert.deepEqual(web.directives("cache-control", "no-store"), null);
  assert.throws(() => web.parseHeaders("no colon here"), /colon/);
  assert.deepEqual(web.searchStatuses("429").map(s => s.code), [429]);
  assert.deepEqual(web.searchStatuses("30x").map(s => s.code), [300, 301, 302, 303, 304, 307, 308]);
  assert.ok(web.searchStatuses("rate limit").some(s => s.code === 429));
  assert.ok(web.searchStatuses("重定向").some(s => s.code === 302));
  assert.deepEqual(web.searchMime("Report.JSON")[0], ["json", "application/json"]);
  assert.deepEqual(web.searchMime("image/jpeg").slice(0, 2).map(([e]) => e), ["jpg", "jpeg"]);
  assert.ok(web.searchMime("font").every(([, t]) => t.includes("font")));
  const ua = web.parseUaDetails("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36");
  assert.deepEqual([ua.browser, ua.browserVersion, ua.engine, ua.os, ua.osVersion, ua.device, ua.model], ["Samsung Internet", "25.0", "Blink", "Android", "14", "mobile", "SM-S918B"]);
  const ios = web.parseUaDetails("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1");
  assert.deepEqual([ios.browser, ios.engine, ios.os, ios.osVersion], ["Chrome (iOS)", "WebKit", "iOS", "18.1"]);
  assert.equal(web.parseUaDetails("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.70").browser, "Microsoft Edge");
  assert.equal(web.parseUaDetails("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)").bot, "Googlebot");
  assert.equal(web.parseUaDetails("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)").device, "bot");
  assert.equal(web.parseUaDetails("Mozilla/5.0 (Linux; Android 13; V2148A Build/TP1A; wv) Chrome/116.0 Mobile Safari/537.36 MicroMessenger/8.0.47").browser, "WeChat");
});

import * as num from "../src/devkit/numeric.ts";

test("number bases: prefixes, BigInt, grouping and two's complement", () => {
  assert.deepEqual(num.parseInteger("0xFF", 10), { value: 255n, base: 16 });
  assert.deepEqual(num.parseInteger("0b1010_1010", 10), { value: 170n, base: 2 });
  assert.equal(num.parseInteger("1,000,000", 10).value, 1000000n);
  assert.equal(num.parseInteger("18446744073709551616", 10).value, 2n ** 64n);
  assert.equal(num.parseInteger("-ff", 16).value, -255n);
  assert.throws(() => num.parseInteger("19", 8), /base-8 digit/);
  assert.equal(num.groupDigits("11111111", 4), "1111 1111");
  assert.equal(num.groupDigits("1234567", 3, ","), "1,234,567");
  assert.deepEqual(num.twosComplement(-1n), { bits: 8, hex: "FF", binary: "11111111" });
  assert.equal(num.twosComplement(-129n).bits, 16);
  assert.equal(num.twosComplement(5n), null);
});

test("subnets: masks, /31 and /32, types and splitting", () => {
  const s = num.subnet("192.168.1.10/24");
  assert.deepEqual([s.network, s.broadcast, s.firstHost, s.lastHost, s.mask, s.wildcard, s.usable, s.type], ["192.168.1.0", "192.168.1.255", "192.168.1.1", "192.168.1.254", "255.255.255.0", "0.0.0.255", 254, "private"]);
  assert.equal(num.subnet("10.0.0.5 255.255.255.252").prefix, 30);
  assert.equal(num.subnet("10.0.0.5/255.255.0.0").network, "10.0.0.0");
  const p2p = num.subnet("203.0.113.4/31");
  assert.deepEqual([p2p.usable, p2p.firstHost, p2p.lastHost, p2p.type], [2, "203.0.113.4", "203.0.113.5", "documentation"]);
  const host = num.subnet("8.8.8.8");
  assert.deepEqual([host.prefix, host.usable, host.type], [32, 1, "public"]);
  assert.equal(num.subnet("0.0.0.0/0").total, 2 ** 32);
  assert.equal(num.subnet("100.64.1.1/10").type, "cgnat");
  assert.throws(() => num.subnet("10.0.0.256/8"), /IPv4/);
  assert.throws(() => num.subnet("10.0.0.1/33"), /between/);
  assert.throws(() => num.subnet("10.0.0.1 255.0.255.0"), /contiguous/);
  assert.equal(num.ipBinary(num.ipToInt("192.168.1.10")), "11000000.10101000.00000001.00001010");
  const parts = num.splitSubnet(num.ipToInt("10.0.0.0"), 24, 26);
  assert.deepEqual(parts.map(p => p.network), ["10.0.0.0/26", "10.0.0.64/26", "10.0.0.128/26", "10.0.0.192/26"]);
  assert.equal(parts[1].range, "10.0.0.65 – 10.0.0.126");
});

test("chmod: octal and symbolic both ways, special bits", () => {
  assert.equal(num.parseMode("755"), 0o755);
  assert.equal(num.parseMode("rwxr-xr-x"), 0o755);
  assert.equal(num.parseMode("-rw-r--r--"), 0o644);
  assert.equal(num.parseMode("rwsr-xr-x"), 0o4755);
  assert.equal(num.parseMode("rwxrwxrwT"), 0o1776);
  assert.equal(num.modeToSymbolic(0o4755), "rwsr-xr-x");
  assert.equal(num.modeToSymbolic(0o1777), "rwxrwxrwt");
  assert.equal(num.modeToSymbolic(0o2640), "rw-r-S---");
  assert.equal(num.modeToOctal(0o644), "644"); assert.equal(num.modeToOctal(0o4755), "4755");
  assert.equal(num.modeToClauses(0o750), "u=rwx,g=rx,o=");
  assert.throws(() => num.parseMode("999"), /octal/);
});

test("colour: parsing, WCAG contrast and passing suggestions", () => {
  assert.deepEqual(num.parseColor("#abc"), [170, 187, 204]);
  assert.deepEqual(num.parseColor("rgb(17 24 39)"), [17, 24, 39]);
  assert.deepEqual(num.parseColor("rgba(255, 0, 0, .5)"), [255, 0, 0]);
  assert.deepEqual(num.parseColor("hsl(0 100% 50%)"), [255, 0, 0]);
  assert.deepEqual(num.parseColor("RebeccaPurple"), [102, 51, 153]);
  assert.throws(() => num.parseColor("notacolor"), /not a colour/);
  assert.equal(num.contrastRatio([0, 0, 0], [255, 255, 255]), 21);
  assert.equal(num.contrastRatio([255, 255, 255], [255, 255, 255]), 1);
  assert.equal(Math.floor(num.contrastRatio(num.parseColor("#777"), [255, 255, 255]) * 100) / 100, 4.47);
  const fix = num.suggestColor(num.parseColor("#777777"), [255, 255, 255], 4.5);
  assert.ok(num.contrastRatio(fix, [255, 255, 255]) >= 4.5);
  assert.ok(num.rgbToHsl(fix)[2] < num.rgbToHsl(num.parseColor("#777777"))[2], "darkens on white");
  const light = num.suggestColor(num.parseColor("#555"), [0, 0, 0], 7);
  assert.ok(num.rgbToHsl(light)[2] > 33, "lightens on black");
  assert.equal(num.rgbToHex(num.hslToRgb(...num.rgbToHsl([18, 52, 86]))), "#123456");
});

test("download time: units, efficiency and formatting", () => {
  assert.equal(num.transferSeconds(1000, "MB", 100, "Mbps"), 80);
  assert.equal(num.transferSeconds(1, "GiB", 1, "Gbps"), 1024 ** 3 * 8 / 1e9);
  assert.equal(num.transferSeconds(100, "MB", 10, "MB/s", 0.5), 20);
  assert.throws(() => num.transferSeconds(1, "MB", 0, "Mbps"), /speed/);
  assert.equal(num.humanDuration(80), "1 min 20 s");
  assert.equal(num.humanDuration(3600 * 26 + 5), "1 d 2 h");
  assert.equal(num.humanDuration(0.25), "250 ms");
  assert.equal(num.humanDuration(90, true), "1 分 30 秒");
});

import { qrPayload, emptyQrFields } from "../src/devkit/qr.ts";

test("QR templates: Wi-Fi escaping, mailto, tel and SMS payloads", () => {
  const f = { ...emptyQrFields, ssid: 'Cafe;"Guest"', password: "p:a,ss\\1", security: "WPA" };
  assert.equal(qrPayload("wifi", f), 'WIFI:T:WPA;S:Cafe\\;\\"Guest\\";P:p\\:a\\,ss\\\\1;;');
  assert.equal(qrPayload("wifi", { ...f, security: "nopass", hidden: true }), 'WIFI:T:nopass;S:Cafe\\;\\"Guest\\";H:true;;');
  assert.equal(qrPayload("wifi", { ...f, ssid: "" }), "");
  assert.equal(qrPayload("email", { ...emptyQrFields, email: "a@b.co", subject: "Hi there", body: "1&2" }), "mailto:a@b.co?subject=Hi%20there&body=1%262");
  assert.equal(qrPayload("phone", { ...emptyQrFields, phone: "+65 6123-4567" }), "tel:+6561234567");
  assert.equal(qrPayload("sms", { ...emptyQrFields, phone: "+1 (415) 555", message: "On my way" }), "SMSTO:+1415555:On my way");
  assert.equal(qrPayload("text", { ...emptyQrFields, text: "hello" }), "hello");
});
