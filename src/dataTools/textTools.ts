/** Pure helpers for the text tools (lines, case, counts, lorem, slug, entities, escapes, redaction, tokens, SQL, XML). */

/* ---------- Sort & dedupe lines ---------- */
export type SortMode = "asc" | "desc" | "natural" | "length" | "none" | "reverse";
export type LineOptions = { sort?: SortMode; dedupe?: boolean; ignoreCase?: boolean; trim?: boolean; removeEmpty?: boolean; locale?: string };
export type LineResult = { lines: string[]; input: number; removedDuplicates: number; removedEmpty: number; duplicates: [string, number][] };
export function processLines(text: string, o: LineOptions = {}): LineResult {
  const { sort = "asc", dedupe = true, ignoreCase = false, trim = true, removeEmpty = true } = o;
  let lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (text.endsWith("\n")) lines.pop();
  const input = lines.length;
  if (trim) lines = lines.map(l => l.trim());
  let removedEmpty = 0;
  if (removeEmpty) { const before = lines.length; lines = lines.filter(l => l.trim() !== ""); removedEmpty = before - lines.length; }
  const key = (l: string) => ignoreCase ? l.toLocaleLowerCase() : l;
  const counts = new Map<string, { line: string; n: number }>();
  for (const l of lines) { const k = key(l); const c = counts.get(k); if (c) c.n++; else counts.set(k, { line: l, n: 1 }); }
  const duplicates = [...counts.values()].filter(c => c.n > 1).map(c => [c.line, c.n] as [string, number]);
  let removedDuplicates = 0;
  if (dedupe) { const seen = new Set<string>(); lines = lines.filter(l => { const k = key(l); if (seen.has(k)) { removedDuplicates++; return false; } seen.add(k); return true; }); }
  const collator = new Intl.Collator(o.locale, { numeric: sort === "natural", sensitivity: ignoreCase ? "accent" : "variant" });
  if (sort === "asc" || sort === "natural") lines.sort(collator.compare);
  else if (sort === "desc") lines.sort((a, b) => collator.compare(b, a));
  else if (sort === "length") lines.sort((a, b) => a.length - b.length || collator.compare(a, b));
  else if (sort === "reverse") lines.reverse();
  return { lines, input, removedDuplicates, removedEmpty, duplicates };
}

/* ---------- Case converter ---------- */
/** Splits identifiers and phrases into words: camelCase, PascalCase, ACRONYMWords, snake_case, kebab-case, digits. */
export function splitWords(text: string): string[] {
  return text
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}
const capWord = (w: string) => w ? w[0].toLocaleUpperCase() + w.slice(1).toLocaleLowerCase() : "";
const SMALL = new Set("a an and as at but by for in nor of on or per the to vs via".split(" "));
export const CASES = ["camel", "pascal", "snake", "constant", "kebab", "train", "dot", "path", "title", "sentence", "upper", "lower"] as const;
export type CaseName = typeof CASES[number];
export const caseLabel: Record<CaseName, string> = { camel: "camelCase", pascal: "PascalCase", snake: "snake_case", constant: "CONSTANT_CASE", kebab: "kebab-case", train: "Train-Case", dot: "dot.case", path: "path/case", title: "Title Case", sentence: "Sentence case", upper: "UPPER CASE", lower: "lower case" };
export function convertCase(text: string, to: CaseName): string {
  if (to === "upper") return text.toLocaleUpperCase();
  if (to === "lower") return text.toLocaleLowerCase();
  if (to === "sentence") { const s = text.toLocaleLowerCase(); return s.replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (_, p: string, c: string) => p + c.toLocaleUpperCase()); }
  if (to === "title") return text.toLocaleLowerCase().replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (w, offset: number) => offset > 0 && SMALL.has(w) ? w : capWord(w));
  const w = splitWords(text), lower = w.map(x => x.toLocaleLowerCase());
  switch (to) {
    case "camel": return lower.map((x, i) => i ? capWord(x) : x).join("");
    case "pascal": return w.map(capWord).join("");
    case "snake": return lower.join("_");
    case "constant": return w.map(x => x.toLocaleUpperCase()).join("_");
    case "kebab": return lower.join("-");
    case "train": return w.map(capWord).join("-");
    case "dot": return lower.join(".");
    default: return lower.join("/");
  }
}

/* ---------- Word counter ---------- */
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const CJK_G = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
export type TextStats = { words: number; cjk: number; latinWords: number; chars: number; charsNoSpaces: number; lines: number; sentences: number; paragraphs: number; readingMinutes: number; speakingMinutes: number; bytes: number };
export function textStats(text: string): TextStats {
  const cjk = (text.match(CJK_G) || []).length;
  const latinWords = (text.replace(CJK_G, " ").match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu) || []).length;
  const chars = [...text].length;
  const charsNoSpaces = [...text.replace(/\s/g, "")].length;
  const trimmed = text.trim();
  const sentences = trimmed ? (trimmed.match(/[^.!?。！？…]+(?:[.!?。！？…]+|$)/g) || []).filter(s => /[\p{L}\p{N}]/u.test(s)).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter(p => p.trim()).length : 0;
  // Typical silent reading: ~238 English words/min, ~300 CJK characters/min; speaking ~150 words or ~200 characters/min.
  const readingMinutes = latinWords / 238 + cjk / 300, speakingMinutes = latinWords / 150 + cjk / 200;
  return { words: cjk + latinWords, cjk, latinWords, chars, charsNoSpaces, lines: text ? text.split("\n").length : 0, sentences, paragraphs, readingMinutes, speakingMinutes, bytes: new TextEncoder().encode(text).length };
}
const STOP = new Set("the a an and or of to in on for is are was were be been it this that with as at by from not no but if then so we you i he she they them his her its our your their my me us do does did have has had will would can could should there here what which who when where how than too very just also into about over 的 了 和 是 在 也 就 都 而 及 与 着 或 一个 我们 你们 他们 这 那 有 不 人 我 你 他 她 它".split(" "));
/** Most frequent words (Intl.Segmenter when available, so Chinese is segmented into words). */
export function topWords(text: string, limit = 10): [string, number][] {
  const counts = new Map<string, number>();
  const add = (w: string) => { const k = w.toLocaleLowerCase(); if (k.length < 2 && !CJK.test(k)) return; if (STOP.has(k) || /^\d+$/.test(k)) return; counts.set(k, (counts.get(k) || 0) + 1); };
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment: (s: string) => Iterable<{ segment: string; isWordLike?: boolean }> } }).Segmenter;
  if (Seg) { for (const s of new Seg(undefined, { granularity: "word" }).segment(text)) if (s.isWordLike) add(s.segment); }
  else for (const w of text.match(/[\p{L}\p{N}]+/gu) || []) add(w);
  return [...counts].filter(([w, n]) => n > 1 || CJK.test(w) && w.length > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);
}

/* ---------- Lorem ipsum ---------- */
const LATIN = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum praesent elementum facilisis leo vel fringilla viverra maecenas accumsan lacus vestibulum sapien pellentesque habitant morbi tristique senectus netus malesuada fames ac turpis egestas integer feugiat scelerisque varius mauris nunc congue nisl vitae suscipit tellus mattis".split(" ");
const HANZI = "的一是在不了有和人这中大为上个国我以要他时来用们生到作地于出就分对成会可主发年动同工也能下过子说产种面而方后多定行学法所民得经十三之进着等部度家电力里如水化高自二理起小物现实加量都两体制机当使点从业本去把性好应开它合还因由其些然前外天政四日那社义事平形相全表间样与关各重新线内数正心反你明看原又么利比或但质气第向道命此变条只没结解问意建月公无系军很情者最立代想已通并提直题党程展五果料象员革位入常文总次品式活设及管特件长求老头基资边流路级少图山统接知较将组见计别她手角期根论运农指几九区强放决西被干做必战先回则任取据处府研".split("");
/** Deterministic pseudo-random placeholder text (seeded, so the same settings give the same text). */
export function placeholderText(count: number, unit: "paragraphs" | "sentences" | "words", o: { language?: "latin" | "zh"; startClassic?: boolean; seed?: number; wordsPerParagraph?: number } = {}): string[] {
  let seed = o.seed ?? 42;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const zh = o.language === "zh";
  const word = () => zh ? Array.from({ length: 1 + Math.floor(rand() * 3) }, () => HANZI[Math.floor(rand() * HANZI.length)]).join("") : LATIN[Math.floor(rand() * LATIN.length)];
  const classic = zh ? ["我们", "相信", "简单", "的", "工具"] : "lorem ipsum dolor sit amet, consectetur adipiscing elit".split(" ");
  let first = o.startClassic !== false;
  const sentence = (len = 6 + Math.floor(rand() * 10)) => {
    const fixed = first ? classic.length : 0;
    const words = first ? [...classic, ...Array.from({ length: Math.max(0, len - classic.length) }, word)] : Array.from({ length: len }, word);
    first = false;
    if (zh) return words.map((w, i) => i > fixed && i < words.length - 1 && rand() < 0.12 ? "，" + w : w).join("") + "。";
    const s = words.map((w, i) => i >= fixed && i > 0 && i < words.length - 2 && rand() < 0.1 ? w + "," : w).join(" ");
    return s[0].toUpperCase() + s.slice(1) + ".";
  };
  const n = Math.max(1, Math.min(unit === "words" ? 5000 : unit === "sentences" ? 500 : 100, Math.floor(count) || 1));
  if (unit === "words") {
    const words = first ? [...classic, ...Array.from({ length: Math.max(0, n - classic.length) }, word)].slice(0, n) : Array.from({ length: n }, word);
    return [zh ? words.join("") : words.join(" ")];
  }
  if (unit === "sentences") return [Array.from({ length: n }, () => sentence()).join(zh ? "" : " ")];
  const target = o.wordsPerParagraph ?? 48;
  return Array.from({ length: n }, () => {
    const out: string[] = []; let total = 0;
    while (total < target) { const len = Math.min(target - total, 6 + Math.floor(rand() * 10)); out.push(sentence(Math.max(len, first ? classic.length : 3))); total += len; }
    return out.join(zh ? "" : " ");
  });
}

/* ---------- Slugs ---------- */
const TRANSLIT: Record<string, string> = { ß: "ss", æ: "ae", Æ: "AE", ø: "o", Ø: "O", đ: "d", Đ: "D", ł: "l", Ł: "L", œ: "oe", Œ: "OE", þ: "th", ð: "d", "&": " and ", "@": " at " };
export function slugify(text: string, o: { separator?: string; lowercase?: boolean; maxLength?: number; asciiOnly?: boolean } = {}): string {
  const sep = o.separator ?? "-";
  let s = text.replace(/[ßæÆøØđĐłŁœŒþð&@]/g, c => TRANSLIT[c] ?? c).normalize("NFKD").replace(/[̀-ͯ]/g, "");
  if (o.lowercase !== false) s = s.toLocaleLowerCase();
  s = s.replace(/['’]/g, "").replace(o.asciiOnly ? /[^A-Za-z0-9]+/g : /[^\p{L}\p{N}]+/gu, sep);
  const esc = sep.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  s = s.replace(new RegExp(`${esc}{2,}`, "g"), sep).replace(new RegExp(`^${esc}|${esc}$`, "g"), "");
  if (o.maxLength && s.length > o.maxLength) { const cut = s.slice(0, o.maxLength + 1); const at = cut.lastIndexOf(sep); s = (at > o.maxLength / 2 ? cut.slice(0, at) : s.slice(0, o.maxLength)).replace(new RegExp(`${esc}$`), ""); }
  return s;
}

/* ---------- HTML entities ---------- */
const NAMED: Record<string, string> = { "&": "amp", "<": "lt", ">": "gt", '"': "quot", "'": "#39", " ": "nbsp", "©": "copy", "®": "reg", "™": "trade", "€": "euro", "£": "pound", "¥": "yen", "—": "mdash", "–": "ndash", "…": "hellip", "“": "ldquo", "”": "rdquo", "‘": "lsquo", "’": "rsquo", "×": "times", "÷": "divide", "°": "deg", "±": "plusmn", "·": "middot", "§": "sect", "¶": "para", "«": "laquo", "»": "raquo" };
export function encodeEntities(text: string, mode: "minimal" | "nonascii" | "all" = "minimal"): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (ch === "&" || ch === "<" || ch === ">" || ch === '"' || ch === "'") out += `&${NAMED[ch]};`;
    else if (mode === "all" && cp > 32 && !/[\w\s]/.test(ch)) out += NAMED[ch] ? `&${NAMED[ch]};` : `&#x${cp.toString(16).toUpperCase()};`;
    else if (mode !== "minimal" && cp > 126) out += NAMED[ch] ? `&${NAMED[ch]};` : `&#x${cp.toString(16).toUpperCase()};`;
    else out += ch;
  }
  return out;
}
const REVERSE_NAMED: Record<string, string> = Object.fromEntries([...Object.entries(NAMED).filter(([, n]) => !n.startsWith("#")).map(([c, n]) => [n, c]), ["apos", "'"], ["hearts", "♥"], ["larr", "←"], ["rarr", "→"], ["uarr", "↑"], ["darr", "↓"], ["check", "✓"], ["laquo", "«"], ["raquo", "»"], ["cent", "¢"], ["half", "½"], ["frac12", "½"], ["frac14", "¼"], ["sup2", "²"], ["micro", "µ"], ["bull", "•"], ["prime", "′"], ["ne", "≠"], ["le", "≤"], ["ge", "≥"], ["infin", "∞"]]);
/** Decodes numeric and named entities. `named` resolves names the built-in table doesn't know (the browser's full list). */
export function decodeEntities(text: string, named?: (name: string) => string | null): string {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z][a-z\d]*);/gi, (whole, body: string) => {
    if (body[0] === "#") { const cp = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10); return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : whole; }
    return REVERSE_NAMED[body] ?? named?.(body) ?? whole;
  });
}

/* ---------- Unicode escapes ---------- */
export type EscapeFormat = "es6" | "json" | "html" | "css" | "python" | "codepoint";
export const escapeFormats: EscapeFormat[] = ["es6", "json", "html", "css", "python", "codepoint"];
export const escapeFormatLabel: Record<EscapeFormat, string> = { es6: "JavaScript \\u{…}", json: "JSON / Java \\uXXXX", html: "HTML &#x…;", css: "CSS \\…", python: "Python \\u / \\U", codepoint: "U+XXXX" };
export function unicodeEscape(text: string, format: EscapeFormat = "es6", all = false): string {
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (!all && cp <= 127) { out += format === "codepoint" ? `U+${cp.toString(16).toUpperCase().padStart(4, "0")} ` : ch; continue; }
    const hex = cp.toString(16);
    switch (format) {
      case "es6": out += `\\u{${hex}}`; break;
      case "json": out += cp > 0xffff ? ch.split("").map(u => `\\u${u.charCodeAt(0).toString(16).padStart(4, "0")}`).join("") : `\\u${hex.padStart(4, "0")}`; break;
      case "html": out += `&#x${hex.toUpperCase()};`; break;
      case "css": out += `\\${hex} `; break;
      case "python": out += cp > 0xffff ? `\\U${hex.padStart(8, "0")}` : `\\u${hex.padStart(4, "0")}`; break;
      default: out += `U+${hex.toUpperCase().padStart(4, "0")} `;
    }
  }
  return format === "codepoint" ? out.trimEnd() : out;
}
/** Decodes \u{…}, \uXXXX (incl. surrogate pairs), \UXXXXXXXX, \xXX, &#x…;, &#…;, U+XXXX and CSS \XXXX escapes mixed in text. */
export function unicodeUnescape(text: string): string {
  const fromCp = (cp: number, whole: string) => cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : whole;
  return text
    .replace(/\\u\{([\da-f]{1,6})\}|\\U([\da-f]{8})|&#x([\da-f]+);|&#(\d+);|U\+([\da-f]{4,6})\s?/gi, (whole, a?: string, b?: string, c?: string, d?: string, e?: string) => fromCp(parseInt(a ?? b ?? c ?? e ?? d!, a ?? b ?? c ?? e ? 16 : 10), whole))
    .replace(/(?:\\u[\da-f]{4})+/gi, run => String.fromCharCode(...run.split("\\u").filter(Boolean).map(h => parseInt(h.slice(0, 4), 16))))
    .replace(/\\x([\da-f]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
    // CSS escapes: a short all-digit run (e.g. a regex \1) only counts when it ends with the CSS terminator space.
    // Only 2–6 hex digits followed by the terminator space (what the encoder emits), or a full 6-digit escape,
    // so Windows paths (C:\data), regex escapes (\d \b) and words like \beef stay untouched.
    .replace(/\\([\da-f]{2,6}) |\\([\da-f]{6})/gi, (whole, a?: string, b?: string) => fromCp(parseInt((a ?? b)!, 16), whole));
}

/* ---------- PII redaction ---------- */
export type PiiKind = "email" | "phone" | "ip" | "card" | "secret" | "idcard";
export const PII_KINDS: PiiKind[] = ["email", "phone", "ip", "card", "secret", "idcard"];
const PII: { kind: PiiKind; re: RegExp; ok?: (m: string) => boolean }[] = [
  { kind: "secret", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g },
  { kind: "secret", re: /\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]*/g },
  { kind: "secret", re: /\b(?:sk|pk|rk)-(?:live-|test-|proj-|ant-)?[A-Za-z0-9_-]{16,}\b|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\bgh[pousr]_[A-Za-z0-9]{30,}\b|\bxox[abprs]-[A-Za-z0-9-]{10,}\b|\bAIza[\w-]{35}\b/g },
  { kind: "secret", re: /(?<=\bBearer\s+)[A-Za-z0-9._~+/-]+=*/gi },
  { kind: "secret", re: /(?<=\b(?:api[_-]?key|secret|token|password|passwd|pwd)\s*[:=]\s*["']?)[^\s"']{6,}/gi },
  { kind: "email", re: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
  { kind: "idcard", re: /\b[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx]\b/g },
  { kind: "card", re: /(?<![+\d])\b(?:\d[ -]?){12,18}\d\b/g, ok: m => luhn(m.replace(/\D/g, "")) },
  { kind: "ip", re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b|\b(?:[\da-f]{1,4}:){7}[\da-f]{1,4}\b/gi },
  { kind: "phone", re: /(?<![\w.+])(?:\+\d{1,3}[ .-]?)?(?:\(\d{1,4}\)[ .-]?)?\d{2,4}[ .-]?\d{3,4}(?:[ .-]?\d{3,4})?(?![\w.])|(?<!\d)1[3-9]\d{9}(?!\d)/g },
];
function luhn(digits: string) { let sum = 0; for (let i = 0; i < digits.length; i++) { let d = Number(digits[digits.length - 1 - i]); if (i % 2) { d *= 2; if (d > 9) d -= 9; } sum += d; } return digits.length >= 13 && sum % 10 === 0; }
export type PiiSpan = { start: number; end: number; kind: PiiKind; text: string };
export function findPii(text: string, kinds: PiiKind[] = PII_KINDS): PiiSpan[] {
  const spans: PiiSpan[] = [];
  const taken = (s: number, e: number) => spans.some(x => s < x.end && e > x.start);
  for (const p of PII) {
    if (!kinds.includes(p.kind)) continue;
    for (const m of text.matchAll(p.re)) {
      const s = m.index!, e = s + m[0].length;
      if (!m[0] || taken(s, e) || (p.ok && !p.ok(m[0]))) continue;
      // Phones need 10+ digits, or 7+ with a country code or area-code brackets, so ranges (2019-2024) and short numbers stay.
      if (p.kind === "phone") { const digits = m[0].replace(/\D/g, "").length; if (digits < 7 || (!/[+(]/.test(m[0]) && digits < 10)) continue; }
      spans.push({ start: s, end: e, kind: p.kind, text: m[0] });
    }
  }
  return spans.sort((a, b) => a.start - b.start);
}
/** Replaces spans with [REDACTED] or numbered placeholders like [EMAIL_1] (the same value gets the same number). */
export function applyRedaction(text: string, spans: PiiSpan[], style: "redacted" | "numbered" = "redacted"): { text: string; mapping: [string, string][] } {
  const ids = new Map<string, string>(), counters = new Map<string, number>();
  let out = "", at = 0;
  for (const s of spans) {
    out += text.slice(at, s.start);
    let label = "[REDACTED]";
    if (style === "numbered") {
      const key = `${s.kind}\u0000${s.text}`;
      label = ids.get(key) ?? "";
      if (!label) { const n = (counters.get(s.kind) || 0) + 1; counters.set(s.kind, n); label = `[${s.kind.toUpperCase()}_${n}]`; ids.set(key, label); }
    }
    out += label; at = s.end;
  }
  return { text: out + text.slice(at), mapping: [...ids].map(([k, v]) => [v, k.split("\u0000")[1]]) };
}

/* ---------- Tokens ---------- */
export const CONTEXT_WINDOWS: [string, number][] = [["8K", 8192], ["32K", 32768], ["128K", 128000], ["200K", 200000], ["1M", 1000000]];

/* ---------- SQL ---------- */
const KEYWORDS = new Set("select from where group by order having limit offset join left right inner outer full cross on using union all intersect except insert into values update set delete create table alter drop as and or not in is null like ilike between exists case when then else end distinct with recursive returning asc desc primary key foreign references default index view if replace conflict do nothing over partition window filter lateral natural fetch first next rows only top count sum avg min max coalesce cast true false".split(" "));
const CLAUSES = ["SELECT DISTINCT", "SELECT", "FROM", "WHERE", "GROUP BY", "ORDER BY", "HAVING", "LIMIT", "OFFSET", "UNION ALL", "UNION", "INTERSECT", "EXCEPT", "INSERT INTO", "VALUES", "UPDATE", "SET", "DELETE FROM", "WITH RECURSIVE", "WITH", "RETURNING", "ON CONFLICT", "WINDOW", "FETCH FIRST"];
const JOINS = ["LEFT OUTER JOIN", "RIGHT OUTER JOIN", "FULL OUTER JOIN", "LEFT JOIN", "RIGHT JOIN", "FULL JOIN", "INNER JOIN", "CROSS JOIN", "NATURAL JOIN", "JOIN"];
type Tok = { t: "ws" | "comment" | "str" | "word" | "num" | "punct" | "op"; v: string };
function sqlTokens(sql: string): Tok[] {
  const re = /(\s+)|(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:''|[^'])*'|"(?:""|[^"])*"|`(?:``|[^`])*`|\[[^\]]*])|(\d+(?:\.\d+)?(?:e[+-]?\d+)?)|([A-Za-z_À-￿][\w$À-￿]*|[@:$]\w+|\?)|([(),;.])|(<=|>=|<>|!=|::|\|\||[-+*/%=<>!~^&|])/giy;
  const out: Tok[] = []; let m: RegExpExecArray | null; let i = 0;
  while (i < sql.length) {
    re.lastIndex = i; m = re.exec(sql);
    if (!m) { out.push({ t: "op", v: sql[i] }); i++; continue; }
    i = re.lastIndex;
    out.push({ t: m[1] ? "ws" : m[2] ? "comment" : m[3] ? "str" : m[4] ? "num" : m[5] ? "word" : m[6] ? "punct" : "op", v: m[0] });
  }
  return out;
}
/** Formats SQL: one clause per line, select columns and AND/OR conditions indented, subqueries nested. */
export function prettySql(sql: string, o: { keywordCase?: "upper" | "lower" | "keep"; indent?: string } = {}): string {
  const kc = o.keywordCase ?? "upper", ind = o.indent ?? "  ";
  const toks = sqlTokens(sql).filter(t => t.t !== "ws");
  if (!toks.length) throw new Error("SQL cannot be empty.");
  const kw = (v: string) => kc === "upper" ? v.toUpperCase() : kc === "lower" ? v.toLowerCase() : v;
  const lines: string[] = []; let line = "";
  let depth = 0; // indentation level
  const stack: { sub: boolean; base: number }[] = [];
  let clause = "";
  const newline = (level: number) => { if (line.trim()) lines.push(line.trimEnd()); line = ind.repeat(Math.max(0, level)); };
  const emit = (v: string, space = true) => { if (space && line.trim() && !/[(.]$/.test(line) && !/^[,).;]/.test(v)) line += " "; line += v; };
  const base = () => stack.length ? stack[stack.length - 1].base : 0;
  const clauseStarts = new Set(CLAUSES.map(c => c.split(" ")[0]));
  const listHasComma = (from: number) => {
    for (let j = from, d = 0; j < toks.length; j++) {
      const v = toks[j].v;
      if (v === "(") d++;
      else if (v === ")") { if (--d < 0) return false; }
      else if (d === 0 && (v === ";" || (toks[j].t === "word" && clauseStarts.has(v.toUpperCase())))) return false;
      else if (d === 0 && v === ",") return true;
    }
    return false;
  };
  for (let i = 0; i < toks.length; i++) {
    const tk = toks[i];
    if (tk.t === "word") {
      // Multi-word clauses / joins
      const ahead = (n: number) => toks.slice(i, i + n).map(x => x.v.toUpperCase()).join(" ");
      const clauseHit = CLAUSES.find(c => ahead(c.split(" ").length) === c);
      const joinHit = JOINS.find(j => ahead(j.split(" ").length) === j);
      if (clauseHit && !(clauseHit === "SET" && clause !== "UPDATE") && !(clauseHit.startsWith("FETCH") && clause === "")) {
        const words = clauseHit.split(" ").length;
        newline(base()); emit(toks.slice(i, i + words).map(x => kw(x.v)).join(" "));
        clause = clauseHit.replace(" DISTINCT", "");
        i += words - 1; depth = base() + 1;
        // Lists break one item per line; a single item (SELECT 1, ORDER BY name) stays on the clause line.
        if (["SELECT", "GROUP BY", "ORDER BY", "SET", "RETURNING", "VALUES"].includes(clause) && listHasComma(i + 1)) newline(depth);
        continue;
      }
      if (joinHit) { const words = joinHit.split(" ").length; newline(base()); emit(toks.slice(i, i + words).map(x => kw(x.v)).join(" ")); i += words - 1; clause = "JOIN"; depth = base() + 1; continue; }
      const up = tk.v.toUpperCase();
      if ((up === "AND" || up === "OR") && ["WHERE", "HAVING", "JOIN", "ON"].includes(clause) && !(up === "AND" && toks[i - 2]?.v.toUpperCase() === "BETWEEN")) { newline(base() + 1); emit(kw(tk.v)); continue; }
      if (up === "ON" && clause === "JOIN") { newline(base() + 1); emit(kw(tk.v)); clause = "ON"; continue; }
      emit(KEYWORDS.has(tk.v.toLowerCase()) && toks[i + 1]?.v !== "." && toks[i - 1]?.v !== "." ? kw(tk.v) : tk.v);
      continue;
    }
    if (tk.v === "(") {
      const isSub = /^(select|with)$/i.test(toks[i + 1]?.v || "");
      const fn = line.trim() && /[\w"`\]]$/.test(line) && !/\b(in|from|join|as|and|or|on|where|not|exists)$/i.test(line.trim());
      emit("(", !fn);
      stack.push({ sub: isSub, base: isSub ? base() + 1 + (clause ? 1 : 0) : base() });
      if (isSub) { clause = ""; }
      continue;
    }
    if (tk.v === ")") {
      const top = stack.pop();
      if (top?.sub) { newline(base() + 1); line += ")"; clause = ""; depth = base() + 1; }
      else emit(")", false);
      continue;
    }
    if (tk.v === ",") { emit(",", false); if (!stack.length || stack[stack.length - 1].sub ? ["SELECT", "GROUP BY", "ORDER BY", "SET", "RETURNING", "VALUES"].includes(clause) : false) newline(depth); continue; }
    if (tk.v === ";") { emit(";", false); lines.push(line.trimEnd()); lines.push(""); line = ""; clause = ""; stack.length = 0; depth = 0; continue; }
    if (tk.v === ".") { line = line.trimEnd() + "."; continue; }
    if (tk.t === "comment") { if (tk.v.startsWith("--")) { emit(tk.v); newline(depth); } else emit(tk.v); continue; }
    emit(tk.v);
  }
  if (line.trim()) lines.push(line.trimEnd());
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  let out = lines.join("\n");
  if (!/;\s*$/.test(out)) out += ";";
  return out.replace(/\(\s+\)/g, "()");
}

/* ---------- XML ---------- */
/** Pretty-prints well-formed XML; elements that only contain text stay on one line. */
export function prettyXml(xml: string, indent = "  "): string {
  if (!xml.trim()) throw new Error("XML cannot be empty.");
  const tokens = xml.match(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?]]>|<!DOCTYPE[^>[]*(?:\[[\s\S]*?])?\s*>|<(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/gi) || [];
  if (tokens.join("") !== xml) throw new Error("Invalid XML token sequence.");
  const out: string[] = [], stack: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    const pad = indent.repeat(stack.length);
    if (!tk.startsWith("<")) { if (tk.trim()) out.push(pad + tk.trim()); continue; }
    if (tk.startsWith("</")) {
      const name = tk.match(/^<\/\s*([^\s>]+)/)?.[1];
      if (stack.pop() !== name) throw new Error(`Mismatched closing tag </${name}>.`);
      out.push(indent.repeat(stack.length) + tk); continue;
    }
    if (/^<(?:!|\?)/.test(tk) || /\/\s*>$/.test(tk)) { out.push(pad + tk); continue; }
    const name = tk.match(/^<\s*([^\s/>]+)/)?.[1];
    if (!name) throw new Error("Invalid opening tag.");
    // Inline <a>text</a> and <a></a>
    const text = tokens[i + 1], close = tokens[i + 2];
    if (text !== undefined && !text.startsWith("<") && close?.startsWith("</") && close.match(/^<\/\s*([^\s>]+)/)?.[1] === name && !text.includes("\n")) { out.push(pad + tk + text.trim() + close); i += 2; continue; }
    if (text?.startsWith("</") && text.match(/^<\/\s*([^\s>]+)/)?.[1] === name) { out.push(pad + tk + text); i += 1; continue; }
    out.push(pad + tk); stack.push(name);
  }
  if (stack.length) throw new Error(`Unclosed tag <${stack[stack.length - 1]}>.`);
  return out.join("\n");
}
export const minifyXml = (xml: string) => { prettyXml(xml); return xml.replace(/>\s+</g, "><").trim(); };
