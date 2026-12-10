/** Hashing, JWT, UUID and password helpers. Everything uses the browser's WebCrypto; nothing leaves the device. */
import { base64Decode, base64Encode, toHex, utf8, utf8OrNull } from "./encoding.ts";

/** MD5 (RFC 1321). Not secure, but still the checksum many download pages publish. */
export function md5(bytes: Uint8Array): string {
  const s = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  const k = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);
  const length = bytes.length, padded = new Uint8Array(((length + 72) >>> 6) << 6);
  padded.set(bytes); padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, (length * 8) >>> 0, true);
  view.setUint32(padded.length - 4, Math.floor(length / 0x20000000), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let offset = 0; offset < padded.length; offset += 64) {
    let a = a0, b = b0, c = c0, d = d0;
    for (let i = 0; i < 64; i++) {
      let f: number, g: number;
      if (i < 16) { f = (b & c) | (~b & d); g = i; }
      else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
      else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const sum = (a + f + k[i] + view.getUint32(offset + g * 4, true)) >>> 0;
      a = d; d = c; c = b; b = (b + ((sum << s[i]) | (sum >>> (32 - s[i])))) >>> 0;
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  const out = new Uint8Array(16), outView = new DataView(out.buffer);
  [a0, b0, c0, d0].forEach((word, i) => outView.setUint32(i * 4, word, true));
  return toHex(out);
}

export const HASHES = ["MD5", "SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const;
export type HashName = (typeof HASHES)[number];
/** Returns raw digest bytes (hex for MD5 is converted back to bytes for a uniform API). */
export async function hashBytes(name: HashName, data: Uint8Array, key?: Uint8Array): Promise<Uint8Array> {
  if (name === "MD5") { if (key) throw new Error("HMAC-MD5 is not available in WebCrypto."); return new Uint8Array(md5(data).match(/../g)!.map(x => parseInt(x, 16))); }
  const buffer = data.slice().buffer;
  if (key) {
    const cryptoKey = await crypto.subtle.importKey("raw", key.slice().buffer, { name: "HMAC", hash: name }, false, ["sign"]);
    return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, buffer));
  }
  return new Uint8Array(await crypto.subtle.digest(name, buffer));
}
/** Normalises an expected checksum (hex any case, or Base64) for comparison. */
export function normaliseDigest(value: string): string {
  const clean = value.trim().replace(/^(sha\d*|md5)[:=-]/i, "").replace(/\s+/g, "");
  if (/^[0-9a-f]+$/i.test(clean)) return clean.toLowerCase();
  try { return toHex(base64Decode(clean)); } catch { return clean.toLowerCase(); }
}

export type JwtParts = { raw: [string, string, string]; header: Record<string, unknown>; payload: unknown; signatureBytes: number };
/** Decodes a JWT without verifying it. Throws a user-facing Error for malformed tokens. */
export function decodeJwt(token: string): JwtParts {
  const clean = token.trim().replace(/^Bearer\s+/i, "");
  const parts = clean.split(".");
  if (parts.length === 5) throw new Error("This looks like an encrypted JWE (5 parts); its payload cannot be read without the key.");
  if (parts.length !== 3) throw new Error(`A JWT has 3 dot-separated parts; this has ${parts.length}.`);
  const json = (part: string, label: string) => {
    let text: string | null;
    try { text = utf8OrNull(base64Decode(part)); } catch { throw new Error(`The ${label} is not valid Base64URL.`); }
    if (text === null) throw new Error(`The ${label} is not UTF-8 text.`);
    try { return JSON.parse(text); } catch { throw new Error(`The ${label} is not valid JSON.`); }
  };
  const header = json(parts[0], "header");
  if (!header || typeof header !== "object" || Array.isArray(header)) throw new Error("The header must be a JSON object.");
  let signatureBytes = 0;
  try { signatureBytes = base64Decode(parts[2]).length; } catch { throw new Error("The signature is not valid Base64URL."); }
  return { raw: [parts[0], parts[1], parts[2]], header, payload: json(parts[1], "payload"), signatureBytes };
}
export type JwtStatus = { state: "expired" | "valid" | "not-yet" | "no-exp"; seconds: number };
/** Expiry status relative to now (seconds since epoch). seconds = time to/after the boundary. */
export function jwtStatus(payload: unknown, now: number): JwtStatus {
  const p = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  if (typeof p.nbf === "number" && p.nbf > now) return { state: "not-yet", seconds: p.nbf - now };
  if (typeof p.exp !== "number") return { state: "no-exp", seconds: 0 };
  return p.exp <= now ? { state: "expired", seconds: now - p.exp } : { state: "valid", seconds: p.exp - now };
}
export const TIME_CLAIMS = ["exp", "nbf", "iat", "auth_time", "updated_at"];

const algParams: Record<string, { name: string; hash: string; namedCurve?: string; saltLength?: number }> = {
  RS256: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, RS384: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-384" }, RS512: { name: "RSASSA-PKCS1-v1_5", hash: "SHA-512" },
  PS256: { name: "RSA-PSS", hash: "SHA-256", saltLength: 32 }, PS384: { name: "RSA-PSS", hash: "SHA-384", saltLength: 48 }, PS512: { name: "RSA-PSS", hash: "SHA-512", saltLength: 64 },
  ES256: { name: "ECDSA", hash: "SHA-256", namedCurve: "P-256" }, ES384: { name: "ECDSA", hash: "SHA-384", namedCurve: "P-384" }, ES512: { name: "ECDSA", hash: "SHA-512", namedCurve: "P-521" },
};
export const isHmacAlg = (alg: unknown) => typeof alg === "string" && /^HS(256|384|512)$/.test(alg);
export const isPublicKeyAlg = (alg: unknown) => typeof alg === "string" && alg in algParams;
/**
 * Verifies a JWT signature locally. HS*: key is the shared secret (UTF-8, or Base64 when secretIsBase64).
 * RS/PS/ES*: key is a PEM public key ("-----BEGIN PUBLIC KEY-----") or a public JWK JSON object.
 */
export async function verifyJwt(token: string, key: string, secretIsBase64 = false): Promise<boolean> {
  const { raw, header } = decodeJwt(token);
  const alg = header.alg, data = utf8(`${raw[0]}.${raw[1]}`), signature = base64Decode(raw[2]);
  if (isHmacAlg(alg)) {
    const secret = secretIsBase64 ? base64Decode(key) : utf8(key);
    const mac = await hashBytes(`SHA-${String(alg).slice(2)}` as HashName, data, secret);
    return mac.length === signature.length && mac.every((b, i) => b === signature[i]);
  }
  if (!isPublicKeyAlg(alg)) throw new Error(alg === "none" ? "alg is “none”: this token is unsigned and must not be trusted." : `Unsupported algorithm: ${String(alg)}.`);
  const params = algParams[alg as string];
  const trimmed = key.trim();
  let cryptoKey: CryptoKey;
  try {
    if (trimmed.startsWith("{")) cryptoKey = await crypto.subtle.importKey("jwk", JSON.parse(trimmed), params, false, ["verify"]);
    else {
      if (/BEGIN (RSA )?PRIVATE KEY|BEGIN EC PRIVATE KEY/.test(trimmed)) throw new Error("Paste the public key, not the private key.");
      if (/BEGIN RSA PUBLIC KEY/.test(trimmed)) throw new Error("PKCS#1 “RSA PUBLIC KEY” is not supported; use a “PUBLIC KEY” (SPKI) PEM or a JWK.");
      const body = trimmed.replace(/-----[^-]+-----/g, "");
      cryptoKey = await crypto.subtle.importKey("spki", base64Decode(body).slice().buffer, params, false, ["verify"]);
    }
  } catch (error) {
    const message = (error as Error).message;
    throw new Error(/public key|PKCS#1/.test(message) ? message : "Could not read this public key for the token's algorithm.");
  }
  return crypto.subtle.verify({ name: params.name, hash: params.hash, saltLength: params.saltLength }, cryptoKey, signature.slice().buffer, data.slice().buffer);
}

/** Unbiased random integer in [0, max) using rejection sampling. */
export function randomInt(max: number, random: (n: number) => Uint32Array = n => crypto.getRandomValues(new Uint32Array(n))): number {
  const limit = Math.floor(0x100000000 / max) * max;
  for (;;) { const value = random(1)[0]; if (value < limit) return value % max; }
}
export type PasswordOptions = { length: number; upper: boolean; lower: boolean; digits: boolean; symbols: boolean; avoidAmbiguous: boolean };
const SETS = { upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ", lower: "abcdefghijklmnopqrstuvwxyz", digits: "0123456789", symbols: "!@#$%^&*-_=+?.:;~" };
const AMBIGUOUS = /[Il1O0o|]/g;
export function passwordPools(options: PasswordOptions): string[] {
  return (Object.keys(SETS) as (keyof typeof SETS)[]).filter(key => options[key]).map(key => options.avoidAmbiguous ? SETS[key].replace(AMBIGUOUS, "") : SETS[key]);
}
/** Generates a password containing at least one character from each selected set. */
export function generatePassword(options: PasswordOptions, random?: (n: number) => Uint32Array): string {
  const pools = passwordPools(options);
  if (!pools.length) throw new Error("Choose at least one character set.");
  const length = Math.max(pools.length, Math.min(256, Math.floor(options.length)));
  const all = pools.join("");
  for (;;) {
    const chars = Array.from({ length }, () => all[randomInt(all.length, random)]);
    if (pools.every(pool => chars.some(c => pool.includes(c)))) return chars.join("");
  }
}
/** Entropy in bits for a random password of this length drawn from the pool. */
export const entropyBits = (length: number, poolSize: number) => poolSize > 1 ? length * Math.log2(poolSize) : 0;
export const strength = (bits: number) => bits < 40 ? "weak" : bits < 64 ? "fair" : bits < 100 ? "strong" : "excellent";

/** UUID v7 (RFC 9562): 48-bit Unix ms timestamp, then random bits. Sorts by creation time. */
export function uuidV7(nowMs = Date.now(), randomBytes: Uint8Array = crypto.getRandomValues(new Uint8Array(10))): string {
  const bytes = new Uint8Array(16);
  let ts = BigInt(nowMs);
  for (let i = 5; i >= 0; i--) { bytes[i] = Number(ts & 0xffn); ts >>= 8n; }
  bytes.set(randomBytes.slice(0, 10), 6);
  bytes[6] = 0x70 | (bytes[6] & 0x0f); bytes[8] = 0x80 | (bytes[8] & 0x3f);
  const hex = toHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
export function uuidV4(randomBytes: Uint8Array = crypto.getRandomValues(new Uint8Array(16))): string {
  const bytes = randomBytes.slice(0, 16); bytes[6] = 0x40 | (bytes[6] & 0x0f); bytes[8] = 0x80 | (bytes[8] & 0x3f);
  const hex = toHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
export type UuidFormat = { upper: boolean; hyphens: boolean; braces: boolean };
export const formatUuid = (id: string, f: UuidFormat) => { let out = f.hyphens ? id : id.replace(/-/g, ""); if (f.upper) out = out.toUpperCase(); return f.braces ? `{${out}}` : out; };
export type UuidInfo = { canonical: string; version: number; variant: string; timestamp?: number; nil?: boolean; max?: boolean };
/** Validates and inspects a UUID; v1/v6/v7 timestamps are returned as Unix ms. */
export function inspectUuid(input: string): UuidInfo {
  const hex = input.trim().replace(/^urn:uuid:/i, "").replace(/[{}-]/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) throw new Error("A UUID has 32 hex digits (8-4-4-4-12).");
  const canonical = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  if (/^0+$/.test(hex)) return { canonical, version: 0, variant: "Nil UUID", nil: true };
  if (/^f+$/.test(hex)) return { canonical, version: 15, variant: "Max UUID", max: true };
  const version = parseInt(hex[12], 16), v = parseInt(hex[16], 16);
  const variant = v < 8 ? "NCS (reserved)" : v < 12 ? "RFC 9562" : v < 14 ? "Microsoft (reserved)" : "Future (reserved)";
  let timestamp: number | undefined;
  if (version === 7) timestamp = parseInt(hex.slice(0, 12), 16);
  if (version === 1 || version === 6) {
    const ticks = version === 1 ? BigInt(`0x${hex.slice(13, 16)}${hex.slice(8, 12)}${hex.slice(0, 8)}`) : BigInt(`0x${hex.slice(0, 12)}${hex.slice(13, 16)}`);
    timestamp = Number((ticks - 122192928000000000n) / 10000n);
  }
  return { canonical, version, variant, timestamp };
}
export const base64UrlOf = (bytes: Uint8Array) => base64Encode(bytes, true);
