/** Pure byte/text encoding helpers for the encoding tools (Base64, Base32, binary, data URI, URL). */

export const utf8 = (text: string) => new TextEncoder().encode(text);
/** Decodes UTF-8 strictly; returns null when the bytes are not valid UTF-8 text. */
export function utf8OrNull(bytes: Uint8Array): string | null {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return null; }
}
/** True when decoded text is mostly printable (so it makes sense to show it as text). */
export function looksPrintable(text: string) {
  if (!text) return true;
  const control = (text.match(/[\u0000-\u0008\u000e-\u001f\u007f]/g) || []).length;
  return control / text.length < 0.05;
}
export const toHex = (bytes: Uint8Array, sep = "") => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join(sep);
export function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/0x/gi, "").replace(/[\s:,-]/g, "");
  if (clean.length % 2 || !/^[0-9a-f]*$/i.test(clean)) throw new Error("Hex must contain pairs of 0-9 and a-f.");
  return new Uint8Array(clean.match(/../g)?.map(x => parseInt(x, 16)) || []);
}
export const formatBytes = (n: number) => n < 1024 ? `${n} B` : n < 1024 ** 2 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 ** 2).toFixed(2)} MB`;

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
/** Base64-encodes bytes. urlSafe uses -_ and drops padding (RFC 4648 §5, as in JWTs). */
export function base64Encode(bytes: Uint8Array, urlSafe = false): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < bytes.length ? B64[n & 63] : "=");
  }
  return urlSafe ? out.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : out;
}
/** Decodes standard or URL-safe Base64; tolerates whitespace, line breaks and missing padding. */
export function base64Decode(input: string): Uint8Array {
  const clean = input.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (!/^[A-Za-z0-9+/]*$/.test(clean)) throw new Error("Input contains characters that are not Base64.");
  if (clean.length % 4 === 1) throw new Error("Base64 length is invalid (one character too many or too few).");
  const out: number[] = [];
  let bits = 0, count = 0;
  for (const char of clean) { bits = (bits << 6) | B64.indexOf(char); count += 6; if (count >= 8) { count -= 8; out.push((bits >> count) & 255); } }
  return new Uint8Array(out);
}
/** Heuristic: does this look like Base64 the user probably wants decoded? */
export function looksLikeBase64(input: string) {
  const clean = input.trim();
  if (clean.length < 8 || /\s{2,}|[^A-Za-z0-9+/=_\-\s]/.test(clean)) return false;
  if (!/[0-9+/=_-]|[A-Z].*[a-z]|[a-z].*[A-Z]/.test(clean)) return false;
  try { const text = utf8OrNull(base64Decode(clean)); return text !== null && looksPrintable(text) && text.length > 0; } catch { return false; }
}

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
/** RFC 4648 Base32; padding optional (TOTP secrets usually omit it). */
export function base32EncodeBytes(bytes: Uint8Array, pad = true): string {
  let bits = 0, count = 0, out = "";
  for (const byte of bytes) { bits = ((bits & 0xff) << 8) | byte; count += 8; while (count >= 5) { out += B32[(bits >> (count - 5)) & 31]; count -= 5; } }
  if (count) out += B32[(bits << (5 - count)) & 31];
  return pad ? out.padEnd(Math.ceil(out.length / 8) * 8, "=") : out;
}
/** Decodes Base32, accepting lowercase, spaces/dashes (as in authenticator setup keys) and missing padding. */
export function base32DecodeBytes(input: string): Uint8Array {
  const clean = input.replace(/[\s-]+/g, "").toUpperCase().replace(/=+$/, "");
  const bad = clean.match(/[^A-Z2-7]/);
  if (bad) throw new Error(`“${bad[0]}” is not a Base32 character (A–Z, 2–7).`);
  let bits = 0, count = 0; const out: number[] = [];
  for (const char of clean) { bits = ((bits & 0xff) << 5) | B32.indexOf(char); count += 5; if (count >= 8) { count -= 8; out.push((bits >> count) & 255); } }
  return new Uint8Array(out);
}
export const looksLikeBase32 = (input: string) => { const c = input.replace(/[\s-]+/g, "").replace(/=+$/, ""); return c.length >= 8 && (/^[A-Z2-7]+$/.test(c) || (/^[a-z2-7]+$/.test(c) && /[2-7]/.test(c))); };

export type ByteFormat = "binary" | "hex" | "decimal" | "octal";
const radix: Record<ByteFormat, number> = { binary: 2, hex: 16, decimal: 10, octal: 8 };
const width: Record<ByteFormat, number> = { binary: 8, hex: 2, decimal: 0, octal: 3 };
export const bytesTo = (bytes: Uint8Array, format: ByteFormat) => Array.from(bytes, b => b.toString(radix[format]).padStart(width[format], "0")).join(" ");
/** Parses space/comma-separated (or continuous binary/hex) bytes in the given format. */
export function bytesFrom(input: string, format: ByteFormat): Uint8Array {
  const text = input.trim().replace(/0[bx]/gi, "");
  if (!text) return new Uint8Array();
  let parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 1 && (format === "binary" || format === "hex")) {
    const size = format === "binary" ? 8 : 2;
    if (parts[0].length % size) throw new Error(format === "binary" ? "Binary must contain complete 8-bit bytes." : "Hex must contain complete 2-digit bytes.");
    parts = parts[0].match(new RegExp(`.{${size}}`, "g")) || [];
  }
  const valid = { binary: /^[01]{1,8}$/, hex: /^[0-9a-f]{1,2}$/i, decimal: /^\d{1,3}$/, octal: /^[0-7]{1,3}$/ }[format];
  return new Uint8Array(parts.map(part => {
    const n = parseInt(part, radix[format]);
    if (!valid.test(part) || n > 255) throw new Error(`“${part}” is not a valid ${format} byte.`);
    return n;
  }));
}
/** Per-character UTF-8 breakdown, e.g. 世 → e4 b8 96. */
export const charBytes = (text: string, limit = 48) => [...text].slice(0, limit).map(char => ({ char, code: `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`, bytes: utf8(char) }));

export type DataUri = { mime: string; params: string[]; base64: boolean; bytes: Uint8Array };
export function parseDataUri(input: string): DataUri {
  const match = input.trim().match(/^data:([^,]*?),([\s\S]*)$/i);
  if (!match) throw new Error("A data URI starts with data: and contains a comma.");
  const meta = match[1].split(";").map(x => x.trim()).filter(Boolean);
  const base64 = meta.at(-1)?.toLowerCase() === "base64";
  if (base64) meta.pop();
  const mime = meta[0]?.includes("/") ? meta.shift()!.toLowerCase() : "text/plain";
  let bytes: Uint8Array;
  if (base64) bytes = base64Decode(match[2]);
  else { try { bytes = utf8(decodeURIComponent(match[2])); } catch { throw new Error("The URI-encoded payload is malformed."); } }
  return { mime, params: meta, base64, bytes };
}
/** Builds a data URI; text types use whichever of percent-encoding or Base64 is shorter. */
export function buildDataUri(bytes: Uint8Array, mime: string, mode: "auto" | "base64" | "percent" = "auto") {
  const isText = /^text\/|\+xml$|\/(json|xml|javascript|svg\+xml)$/.test(mime);
  const text = isText ? utf8OrNull(bytes) : null;
  const b64 = `data:${mime};base64,${base64Encode(bytes)}`;
  if (text === null || mode === "base64") return b64;
  const charset = mime.startsWith("text/") && !/^[\x20-\x7e\n\r\t]*$/.test(text) ? ";charset=utf-8" : "";
  const pct = `data:${mime}${charset},${encodeURIComponent(text).replace(/%2F/g, "/").replace(/%3A/g, ":").replace(/%3D/g, "=")}`;
  if (mode === "percent") return pct;
  return pct.length <= b64.length ? pct : b64;
}

export type UrlMode = "component" | "uri" | "form";
/** component: encodeURIComponent (a query value); uri: encodeURI (keeps :/?&=#); form: application/x-www-form-urlencoded (+ for spaces). */
export function urlEncode(text: string, mode: UrlMode) {
  if (mode === "uri") return encodeURI(text);
  const encoded = encodeURIComponent(text);
  return mode === "form" ? encoded.replace(/%20/g, "+").replace(/[!'()*]/g, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`) : encoded;
}
export function urlDecode(text: string, plusAsSpace: boolean) {
  const source = plusAsSpace ? text.replace(/\+/g, " ") : text;
  try { return decodeURIComponent(source); } catch { throw new Error("Malformed percent-encoding (a % must be followed by two hex digits)."); }
}
/** True when the text still contains percent-escapes after decoding (double-encoded input). */
export const stillEncoded = (text: string) => /%[0-9a-f]{2}/i.test(text);
export const looksUrlEncoded = (text: string) => /%[0-9a-f]{2}/i.test(text) && !/\s/.test(text.trim());

export type QueryParam = { key: string; value: string };
export type ParsedUrl = { base: string; protocol: string; host: string; port: string; path: string; hash: string; params: QueryParam[] };
/** Splits a full URL or a bare query string into parts and ordered params (repeated keys kept). */
export function parseUrlParts(input: string): ParsedUrl {
  const text = input.trim();
  const q = text.indexOf("?"), h = text.indexOf("#", q < 0 ? 0 : q);
  const isBareQuery = q < 0 && /[=&]/.test(text) && !/^[a-z][a-z0-9+.-]*:\/\//i.test(text);
  const base = isBareQuery ? "" : q >= 0 ? text.slice(0, q) : h >= 0 ? text.slice(0, h) : text;
  const query = isBareQuery ? text.replace(/^\?/, "") : q >= 0 ? text.slice(q + 1, h >= 0 ? h : undefined) : "";
  const hash = h >= 0 ? text.slice(h + 1) : "";
  let protocol = "", host = "", port = "", path = base;
  const m = base.match(/^([a-z][a-z0-9+.-]*:)\/\/([^/:]*)(?::(\d+))?(.*)$/i);
  if (m) { protocol = m[1]; host = m[2]; port = m[3] || ""; path = m[4] || "/"; }
  const params: QueryParam[] = [];
  for (const piece of query.split("&")) {
    if (!piece) continue;
    const i = piece.indexOf("=");
    const raw = [i < 0 ? piece : piece.slice(0, i), i < 0 ? "" : piece.slice(i + 1)];
    const [key, value] = raw.map(x => { try { return decodeURIComponent(x.replace(/\+/g, " ")); } catch { return x; } });
    params.push({ key, value });
  }
  return { base, protocol, host, port, path, hash, params };
}
export function buildUrl(base: string, params: QueryParam[], hash: string) {
  const query = params.filter(p => p.key || p.value).map(p => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`).join("&");
  return `${base}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
}
