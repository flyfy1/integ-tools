/** Regex matching for the tester. runRegex must stay self-contained: it is also stringified into a Worker. */

export type RegexMatch = { index: number; text: string; groups: (string | null)[]; named: Record<string, string | null> | null };
export type RegexRun = { ok: true; matches: RegexMatch[]; truncated: boolean; replaced: string | null } | { ok: false; error: string };
export type RegexJob = { pattern: string; flags: string; text: string; replace: string | null; limit?: number };

export function runRegex(job: RegexJob): RegexRun {
  try {
    const re = new RegExp(job.pattern, job.flags);
    const limit = job.limit || 5000, matches: RegexMatch[] = [];
    const pack = (m: RegExpExecArray): RegexMatch => ({ index: m.index, text: m[0], groups: m.slice(1).map(g => g === undefined ? null : g), named: m.groups ? Object.fromEntries(Object.entries(m.groups).map(([k, v]) => [k, v === undefined ? null : v])) : null });
    let truncated = false;
    if (re.global) {
      re.lastIndex = 0;
      for (let m = re.exec(job.text); m; m = re.exec(job.text)) {
        if (matches.length >= limit) { truncated = true; break; }
        matches.push(pack(m));
        if (m[0] === "") {
          const cp = job.text.codePointAt(re.lastIndex);
          re.lastIndex += /[uv]/.test(job.flags) && cp !== undefined && cp > 0xffff ? 2 : 1;
        }
      }
    } else {
      const m = re.exec(job.text);
      if (m) matches.push(pack(m));
    }
    const replaced = job.replace === null ? null : job.text.replace(new RegExp(job.pattern, job.flags), job.replace);
    return { ok: true, matches, truncated, replaced };
  } catch (error) {
    return { ok: false, error: (error as Error).message };
  }
}

/** Splits text into plain and matched pieces for highlighting (matches never overlap). */
export function highlightPieces(text: string, matches: RegexMatch[], maxChars = 200_000): { text: string; match: number }[] {
  const out: { text: string; match: number }[] = [];
  let at = 0;
  matches.forEach((m, i) => {
    if (m.index >= maxChars) return;
    if (m.index > at) out.push({ text: text.slice(at, m.index), match: -1 });
    if (m.text) out.push({ text: m.text, match: i });
    at = Math.max(at, m.index + m.text.length);
  });
  if (at < Math.min(text.length, maxChars)) out.push({ text: text.slice(at, maxChars), match: -1 });
  return out;
}

/** The pattern as a JavaScript regex literal. */
export const regexLiteral = (pattern: string, flags: string) => `/${pattern.replace(/(?<!\\)\//g, "\\/") || "(?:)"}/${flags}`;
