/** Timestamp, time-zone and cron helpers. Functions that depend on "now" take it as a parameter. */

export type TimeUnit = "seconds" | "milliseconds" | "microseconds" | "nanoseconds" | "date";
/** Parses Unix seconds/ms/µs/ns (detected by digit count) or any date string Date can read (ISO 8601, RFC 2822). */
export function parseTimeInput(input: string): { ms: number; unit: TimeUnit } {
  const text = input.trim().replace(/[_,](?=\d{3})/g, "");
  if (!text) throw new Error("Enter a timestamp or a date.");
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    const digits = text.replace(/^-/, "").split(".")[0].length;
    const n = Number(text);
    const unit: TimeUnit = digits <= 11 ? "seconds" : digits <= 14 ? "milliseconds" : digits <= 17 ? "microseconds" : "nanoseconds";
    const ms = unit === "seconds" ? n * 1000 : unit === "milliseconds" ? n : unit === "microseconds" ? n / 1000 : n / 1e6;
    if (!Number.isFinite(ms) || Math.abs(ms) > 8.64e15) throw new Error("This number is outside the supported date range.");
    return { ms, unit };
  }
  const ms = Date.parse(text);
  if (Number.isNaN(ms)) throw new Error("Not a recognised timestamp or date. Try 1700000000 or 2026-12-10T08:00:00Z.");
  return { ms, unit: "date" };
}
/** Human relative time ("3 days ago", "in 2 hours") using Intl for the locale. */
export function relativeTime(ms: number, now: number, locale: string): string {
  const diff = (ms - now) / 1000, abs = Math.abs(diff);
  const [value, unit]: [number, Intl.RelativeTimeFormatUnit] = abs < 60 ? [diff, "second"] : abs < 3600 ? [diff / 60, "minute"] : abs < 86400 ? [diff / 3600, "hour"] : abs < 86400 * 30 ? [diff / 86400, "day"] : abs < 86400 * 365 ? [diff / (86400 * 30.44), "month"] : [diff / (86400 * 365.25), "year"];
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(Math.round(value), unit);
}
/** Duration like "2 h 5 min" / "3 d 4 h" for validity windows. */
export function shortDuration(seconds: number, zh = false): string {
  const s = Math.round(Math.abs(seconds));
  const parts: [number, string, string][] = [[Math.floor(s / 86400), "d", "天"], [Math.floor(s % 86400 / 3600), "h", "小时"], [Math.floor(s % 3600 / 60), "min", "分钟"], [s % 60, "s", "秒"]];
  const shown = parts.filter(([n]) => n > 0).slice(0, 2);
  if (!shown.length) return zh ? "0 秒" : "0 s";
  return shown.map(([n, en, cn]) => zh ? `${n} ${cn}` : `${n} ${en}`).join(" ");
}

/** Offset of a time zone from UTC at an instant, in minutes (e.g. +480 for Asia/Shanghai). */
export function zoneOffset(ms: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
}
/** Converts a wall-clock "YYYY-MM-DDTHH:mm" in a zone to a UTC instant. */
export function wallTimeToUtc(wall: string, timeZone: string): number {
  const m = wall.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (!m) throw new Error("Use a date and time like 2026-12-10 09:00.");
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  let utc = guess - zoneOffset(guess, timeZone) * 60000;
  utc = guess - zoneOffset(utc, timeZone) * 60000;
  return utc;
}
/** Wall clock in a zone as "YYYY-MM-DDTHH:mm" (for datetime-local inputs). */
export function utcToWallTime(ms: number, timeZone: string): string {
  const d = new Date(ms + zoneOffset(ms, timeZone) * 60000);
  return d.toISOString().slice(0, 16);
}
export const formatOffset = (minutes: number) => `UTC${minutes < 0 ? "−" : "+"}${String(Math.floor(Math.abs(minutes) / 60)).padStart(2, "0")}:${String(Math.abs(minutes) % 60).padStart(2, "0")}`;
/** Calendar-day difference between two zones' wall dates at one instant (-1, 0, +1). */
export function dayShift(ms: number, from: string, to: string): number {
  const day = (zone: string) => Math.floor((ms + zoneOffset(ms, zone) * 60000) / 86400000);
  return day(to) - day(from);
}

// ---------- cron ----------
export type CronField = { raw: string; values: number[]; any: boolean };
export type Cron = { fields: CronField[]; macro?: string };
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
export const CRON_LIMITS: [number, number][] = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
const MACROS: Record<string, string> = { "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *", "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *" };
export class CronError extends Error { field: number; constructor(message: string, field: number) { super(message); this.field = field; } }

function parseField(raw: string, index: number): CronField {
  const [min, max] = CRON_LIMITS[index];
  const names = index === 3 ? MONTHS : index === 4 ? DAYS : null;
  const value = (token: string) => {
    const upper = token.toUpperCase();
    if (names && names.includes(upper)) return names.indexOf(upper) + (index === 3 ? 1 : 0);
    if (!/^\d+$/.test(token)) throw new CronError(`“${token}” is not a number${names ? " or name" : ""}.`, index);
    const n = Number(token);
    if (n < min || n > max) throw new CronError(`${n} is outside ${min}–${max}.`, index);
    return n;
  };
  const set = new Set<number>();
  for (const part of raw.split(",")) {
    if (!part) throw new CronError("Empty list item.", index);
    const [range, stepText] = part.split("/");
    const step = stepText === undefined ? 1 : Number(stepText);
    if (!Number.isInteger(step) || step < 1) throw new CronError(`Step “${stepText}” must be a positive whole number.`, index);
    let from: number, to: number;
    if (range === "*" || range === "?") { from = min; to = index === 4 ? 6 : max; }
    else if (range.includes("-")) { const [a, b] = range.split("-"); from = value(a); to = value(b); if (from > to) throw new CronError(`Range ${range} runs backwards.`, index); }
    else { from = value(range); to = stepText === undefined ? from : (index === 4 ? 6 : max); }
    for (let n = from; n <= to; n += step) set.add(index === 4 && n === 7 ? 0 : n);
  }
  return { raw, values: [...set].sort((a, b) => a - b), any: raw === "*" || raw === "?" };
}
/** Parses a standard 5-field cron expression or an @macro. Throws CronError with the failing field index. */
export function parseCron(expression: string): Cron {
  const text = expression.trim().replace(/\s+/g, " ");
  if (/^@reboot$/i.test(text)) throw new CronError("@reboot runs once at startup and has no schedule.", -1);
  const macro = MACROS[text.toLowerCase()];
  const parts = (macro || text).split(" ");
  if (parts.length === 6) throw new CronError("6 fields: this tool reads the standard 5-field format (minute hour day month weekday); remove the seconds or year field.", -1);
  if (parts.length !== 5) throw new CronError(`A cron expression has 5 fields; this has ${text ? parts.length : 0}.`, -1);
  return { fields: parts.map(parseField), macro: macro ? text.toLowerCase() : undefined };
}
function dayMatches(cron: Cron, date: Date) {
  const [, , dom, , dow] = cron.fields;
  const d = dom.values.includes(date.getDate()), w = dow.values.includes(date.getDay());
  // Vixie cron: when either field starts with * both must match; when both are restricted, either may match.
  const star = (f: CronField) => f.raw.startsWith("*") || f.raw === "?";
  return star(dom) || star(dow) ? d && w : d || w;
}
/** Next run times after `from`, in the runtime's local time zone. */
export function nextRuns(cron: Cron, from: Date, count = 5): Date[] {
  const [minute, hour, , month] = cron.fields;
  const runs: Date[] = [];
  const d = new Date(from.getTime()); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1);
  const limit = from.getTime() + 5 * 366 * 86400000;
  while (runs.length < count && d.getTime() < limit) {
    if (!month.values.includes(d.getMonth() + 1)) { d.setMonth(d.getMonth() + 1, 1); d.setHours(0, 0, 0, 0); continue; }
    if (!dayMatches(cron, d)) { d.setDate(d.getDate() + 1); d.setHours(0, 0, 0, 0); continue; }
    if (!hour.values.includes(d.getHours())) { d.setHours(d.getHours() + 1, 0, 0, 0); continue; }
    if (!minute.values.includes(d.getMinutes())) { d.setMinutes(d.getMinutes() + 1, 0, 0); continue; }
    runs.push(new Date(d.getTime())); d.setMinutes(d.getMinutes() + 1);
  }
  return runs;
}

const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const EN_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const ZH_DAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
const pad = (n: number) => String(n).padStart(2, "0");

/** Describes one field's raw text (e.g. "1-5", "*\/15", "MON,WED") in words. */
function fieldWords(raw: string, index: number, zh: boolean): string {
  const name = (token: string) => {
    const upper = token.toUpperCase();
    if (index === 3) { const n = MONTHS.includes(upper) ? MONTHS.indexOf(upper) + 1 : Number(token); return zh ? `${n} 月` : EN_MONTHS[n - 1]; }
    if (index === 4) { const n = DAYS.includes(upper) ? DAYS.indexOf(upper) : Number(token); return zh ? ZH_DAYS[n] : EN_DAYS[n]; }
    return token;
  };
  const items = raw.split(",").map(part => {
    const [range, step] = part.split("/");
    const span = range === "*" || range === "?" ? "" : range.includes("-") ? (zh ? `${name(range.split("-")[0])} 到 ${name(range.split("-")[1])}` : `${name(range.split("-")[0])} through ${name(range.split("-")[1])}`) : name(range);
    if (step === undefined) return span;
    const unit = zh ? ["分钟", "小时", "天", "个月", "天"][index] : ["minute", "hour", "day-of-month", "month", "day-of-week"][index];
    const every = zh ? `每 ${step} ${unit}` : `every ${ordinal(Number(step))} ${unit}`;
    return span ? (zh ? `${span}${range.includes("-") ? "" : " 起"}${every}` : `${every} from ${span}${range.includes("-") ? "" : ` through ${name(String(index === 4 ? 6 : CRON_LIMITS[index][1]))}`}`) : every;
  });
  if (zh) return items.join("、");
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0];
}
/** Explains each field for the per-field breakdown under the input. */
export function fieldMeaning(cron: Cron, index: number, zh: boolean): string {
  const f = cron.fields[index];
  if (f.any) return zh ? ["每分钟", "每小时", "每天", "每月", "每天"][index] : ["every minute", "every hour", "every day", "every month", "any weekday"][index];
  const words = fieldWords(f.raw, index, zh);
  if (index > 2 || f.raw.includes("/")) return words;
  return zh ? `${words} ${["分", "点", "号"][index]}` : `${["minute", "hour", "day"][index]} ${words}`;
}
/** crontab.guru-style sentence, e.g. "At 09:00 on every day-of-week from Monday through Friday." */
export function describeCron(cron: Cron, zh = false): string {
  if (zh) return describeCronZh(cron);
  const [minute, hour, dom, month, dow] = cron.fields;
  const single = (f: CronField) => /^\d+$/.test(f.raw);
  const bits: string[] = [];
  if (single(minute) && single(hour)) bits.push(`At ${pad(+hour.raw)}:${pad(+minute.raw)}`);
  else if (single(minute) && /^[\d,]+$/.test(hour.raw) && hour.values.length <= 4) bits.push(`At ${hour.values.map(h => `${pad(h)}:${pad(+minute.raw)}`).join(", ")}`);
  else {
    bits.push(minute.any ? "At every minute" : `At ${minute.raw.includes("/") ? "" : "minute "}${fieldWords(minute.raw, 0, false)}`);
    if (!hour.any) bits.push(`past ${hour.raw.includes("/") ? "" : "hour "}${fieldWords(hour.raw, 1, false)}`);
  }
  const dayParts: string[] = [];
  if (!dom.any) dayParts.push(`on ${dom.raw.includes("/") ? "" : "day-of-month "}${fieldWords(dom.raw, 2, false)}`);
  if (!dow.any) dayParts.push(`on ${fieldWords(dow.raw, 4, false)}`);
  if (dayParts.length) bits.push(dayParts.join(" or "));
  if (!month.any) bits.push(`in ${fieldWords(month.raw, 3, false)}`);
  return `${bits.join(" ")}.`.replace(/\s+/g, " ");
}

function describeCronZh(cron: Cron): string {
  const [minute, hour, dom, month, dow] = cron.fields;
  const single = (f: CronField) => /^\d+$/.test(f.raw);
  const list = (f: CronField, unit: string, ordinalPrefix: boolean) => f.raw.split(",").map(part => {
    const [range, step] = part.split("/");
    const span = range === "*" || range === "?" ? "" : range.includes("-") ? `${range.split("-")[0]} 到 ${range.split("-")[1]} ${unit}` : `${ordinalPrefix ? "第 " : ""}${range} ${unit}`;
    return step === undefined ? span : `${span ? `${span}${range.includes("-") ? "内" : "起"}` : ""}每 ${step} ${unit === "点" ? "小时" : unit}`;
  }).join("、");
  let time: string;
  if (single(minute) && /^[\d,]+$/.test(hour.raw) && hour.values.length <= 4) time = hour.values.map(h => `${pad(h)}:${pad(+minute.raw)}`).join("、");
  else {
    const m = minute.any ? "每分钟" : minute.raw.includes("/") ? list(minute, "分钟", true) : `${list(minute, "分钟", true)}`;
    const h = hour.any ? "" : list(hour, "点", false);
    time = !h ? (minute.any || minute.raw.includes("/") ? m : `每小时的${m}`) : minute.any || minute.raw.includes("/") ? `${h}${hour.raw.includes("/") ? "，" : "内"}${m}` : `${h}的${m}`;
  }
  const monthText = month.any ? "" : list({ ...month, raw: month.raw.replace(/[a-z]{3}/gi, name => String(MONTHS.indexOf(name.toUpperCase()) + 1)) }, "月", false) + " ";
  const domText = dom.any ? "" : dom.raw.includes("/") ? list(dom, "天", false) : `${monthText ? "" : "每月 "}${list(dom, "号", false)}`;
  const dowText = dow.any ? "" : dow.raw.split(",").map(part => part.split("/")[0].split("-").map(x => ZH_DAYS[DAYS.includes(x.toUpperCase()) ? DAYS.indexOf(x.toUpperCase()) : Number(x)] ?? x).join("到")).join("、");
  const days = [domText && `${monthText}${domText}`, dowText && `${domText ? "" : monthText ? `${monthText}的` : ""}${dowText}`].filter(Boolean).join("或");
  const prefix = days || (monthText ? `${monthText}每天` : single(hour) || /^[\d,]+$/.test(hour.raw) && single(minute) ? "每天" : "");
  return `${prefix}${prefix ? " " : ""}${time}${/\d$/.test(time) ? " " : ""}执行。`.replace(/\s+/g, " ").replace(/ 的/g, "的");
}
