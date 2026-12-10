import { useEffect, useMemo, useState } from "react";
import type { Locale } from "../i18n";
import { CRON_LIMITS, CronError, dayShift, describeCron, fieldMeaning, formatOffset, nextRuns, parseCron, parseTimeInput, relativeTime, utcToWallTime, wallTimeToUtc, zoneOffset } from "./time.ts";
import { CopyButton, ErrorNote, Field, Rows, Shell, Summary, useToolUse, useTr } from "./ui";

const intlLocale = (locale: Locale) => locale === "zh" ? "zh-CN" : locale;
const localZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } };
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), intervalMs); return () => clearInterval(id); }, [intervalMs]);
  return now;
}

const UNIT_LABEL: Record<string, [string, string]> = { seconds: ["Unix seconds", "Unix 秒"], milliseconds: ["Unix milliseconds", "Unix 毫秒"], microseconds: ["Unix microseconds", "Unix 微秒"], nanoseconds: ["Unix nanoseconds", "Unix 纳秒"], date: ["Date text", "日期文本"] };
export function TimestampTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse();
  const now = useNow();
  const [input, setInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const zone = localZone();
  const parsed = useMemo(() => { try { return { ok: true as const, ...parseTimeInput(input) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [input]);
  const fmt = (ms: number, timeZone?: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "full", timeStyle: "long", timeZone }).format(new Date(ms));
  return <Shell locale={locale}>
    <div className="dk-toolbar">
      <span className="dk-label">{tr("Now", "当前")}</span><b className="dk-mono">{Math.floor(now / 1000)}</b>
      <CopyButton text={String(Math.floor(now / 1000))} locale={locale}/>
      <button type="button" onClick={() => { setInput(String(Math.floor(Date.now() / 1000))); used(); }}>{tr("Use now", "用当前时间")}</button>
      <button type="button" onClick={() => { setInput(String(Date.now())); used(); }}>{tr("Now in ms", "当前毫秒")}</button>
    </div>
    <Field label={tr("Timestamp or date", "时间戳或日期")}><textarea className="dk-short" value={input} spellCheck={false} placeholder="1700000000 · 1700000000000 · 2026-12-10T08:00:00Z" onChange={e => { setInput(e.target.value); used(); }}/></Field>
    <p className="dk-hint">{tr("Seconds, milliseconds, microseconds and nanoseconds are detected from the number of digits; ISO 8601 and RFC 2822 dates also work.", "根据位数自动识别秒、毫秒、微秒、纳秒；也支持 ISO 8601 和 RFC 2822 日期。")}</p>
    <div style={{ marginTop: 12 }}>
      {!parsed.ok ? <ErrorNote message={parsed.error}/> : <>
        <Summary detail={tr(`Read as ${UNIT_LABEL[parsed.unit][0].toLowerCase()}`, `识别为${UNIT_LABEL[parsed.unit][1]}`)}>{relativeTime(parsed.ms, now, intlLocale(locale))}</Summary>
        <Rows locale={locale} rows={[
          { label: tr("Unix seconds", "Unix 秒"), value: String(Math.floor(parsed.ms / 1000)) },
          { label: tr("Unix milliseconds", "Unix 毫秒"), value: String(Math.round(parsed.ms)) },
          { label: "ISO 8601 (UTC)", value: new Date(parsed.ms).toISOString() },
          { label: tr(`Your time zone (${zone})`, `你的时区（${zone}）`), value: fmt(parsed.ms), mono: false, hint: `${formatOffset(zoneOffset(parsed.ms, zone))} · ${utcToWallTime(parsed.ms, zone).replace("T", " ")}` },
          { label: "UTC", value: fmt(parsed.ms, "UTC"), mono: false },
          { label: "RFC 7231 (HTTP)", value: new Date(parsed.ms).toUTCString() },
        ]}/>
      </>}
    </div>
  </Shell>;
}

const DEFAULT_ZONES = ["UTC", "America/Los_Angeles", "America/New_York", "Europe/London", "Asia/Shanghai", "Asia/Tokyo"];
const zoneName = (zone: string) => zone.split("/").pop()!.replace(/_/g, " ");
const allZones = () => { try { return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? DEFAULT_ZONES; } catch { return DEFAULT_ZONES; } };
const validZone = (zone: string) => { try { new Intl.DateTimeFormat("en", { timeZone: zone }); return true; } catch { return false; } };
export function TimezoneTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse();
  const here = localZone();
  const [source, setSource] = useState(here);
  const [wall, setWall] = useState(() => utcToWallTime(Date.now(), here));
  const [zones, setZones] = useState(() => [...new Set([here, ...DEFAULT_ZONES])]);
  const [adding, setAdding] = useState("");
  const options = useMemo(() => allZones(), []);
  const instant = useMemo(() => { try { return wallTimeToUtc(wall, source); } catch { return null; } }, [wall, source]);
  const add = (zone: string) => { const z = options.find(o => o.toLowerCase() === zone.trim().toLowerCase()) || zone.trim(); if (validZone(z) && !zones.includes(z)) { setZones([...zones, z]); used(); } setAdding(""); };
  const rows = instant === null ? [] : [source, ...zones.filter(z => z !== source)].map(zone => {
    const wallTime = utcToWallTime(instant, zone), hour = Number(wallTime.slice(11, 13));
    return { zone, wallTime, hour, offset: zoneOffset(instant, zone), shift: dayShift(instant, source, zone) };
  });
  const dateFmt = (ms: number, zone: string) => new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", month: "short", day: "numeric", timeZone: zone }).format(new Date(ms));
  return <Shell locale={locale}>
    <div className="dk-grid">
      <Field label={tr("Date and time", "日期和时间")}><input type="datetime-local" value={wall} onChange={e => { setWall(e.target.value); used(); }}/></Field>
      <Field label={tr("In time zone", "所在时区")}><select value={source} onChange={e => { setSource(e.target.value); used(); }}>{[...new Set([source, ...zones, ...options])].map(z => <option key={z} value={z}>{z}{z === here ? tr(" (yours)", "（本地）") : ""}</option>)}</select></Field>
    </div>
    <div className="dk-toolbar" style={{ marginTop: 10 }}><button type="button" onClick={() => setWall(utcToWallTime(Date.now(), source))}>{tr("Now", "现在")}</button></div>
    {instant === null ? <ErrorNote message={tr("Pick a date and time.", "请选择日期和时间。")}/> : <>
      <Summary detail={tr("Green = 09–18 working hours, amber = early/late, grey = night.", "绿色 = 09–18 工作时间，黄色 = 早晚，灰色 = 夜间。")}>{`${dateFmt(instant, source)} ${wall.slice(11, 16)} ${zoneName(source)} = ${new Date(instant).toISOString().slice(11, 16)} UTC`}</Summary>
      <div className="dk-table-wrap dk-tz"><table className="dk-table dk-tz-row"><thead><tr><th>{tr("Time zone", "时区")}</th><th>{tr("Local time", "当地时间")}</th><th/></tr></thead>
        <tbody>{rows.map(r => <tr key={r.zone} className={r.hour < 7 || r.hour >= 22 ? "is-night" : ""}>
          <td><b>{zoneName(r.zone)}</b>{r.zone === source && <span className="dk-badge" style={{ marginLeft: 6 }}>{tr("source", "源")}</span>}<br/><small className="dk-mono">{r.zone} · {formatOffset(r.offset)}</small></td>
          <td><span className={`dk-dot ${r.hour >= 9 && r.hour < 18 ? "work" : r.hour >= 7 && r.hour < 22 ? "edge" : ""}`}/><b className="dk-mono dk-tz-time">{r.wallTime.slice(11, 16)}</b> <span className="dk-tz-date">{dateFmt(instant, r.zone)}</span>{r.shift !== 0 && <span className="dk-badge warn" style={{ marginLeft: 6 }}>{r.shift > 0 ? "+" : ""}{r.shift} {tr(Math.abs(r.shift) === 1 ? "day" : "days", "天")}</span>}</td>
          <td>{r.zone !== source && <button type="button" aria-label={tr(`Remove ${r.zone}`, `删除 ${r.zone}`)} onClick={() => setZones(zones.filter(z => z !== r.zone))}>✕</button>}</td>
        </tr>)}</tbody></table></div>
      <form className="dk-toolbar" style={{ marginTop: 10 }} onSubmit={e => { e.preventDefault(); add(adding); }}>
        <input list="dk-zones" value={adding} onChange={e => setAdding(e.target.value)} placeholder={tr("Add a time zone, e.g. Europe/Berlin", "添加时区，例如 Europe/Berlin")} aria-label={tr("Add a time zone", "添加时区")} style={{ maxWidth: 360 }}/>
        <datalist id="dk-zones">{options.map(z => <option key={z} value={z}/>)}</datalist>
        <button type="submit" disabled={!validZone(options.find(o => o.toLowerCase() === adding.trim().toLowerCase()) || adding.trim() || "-")}>+ {tr("Add", "添加")}</button>
      </form>
      <p className="dk-hint">{tr("Daylight-saving rules come from your browser's time-zone database (IANA).", "夏令时规则来自浏览器内置的 IANA 时区数据库。")}</p>
    </>}
  </Shell>;
}

const FIELD_NAMES: [string, string][] = [["minute", "分钟"], ["hour", "小时"], ["day (month)", "日"], ["month", "月"], ["day (week)", "星期"]];
const PRESETS: [string, string, string][] = [["*/5 * * * *", "Every 5 minutes", "每 5 分钟"], ["0 * * * *", "Hourly", "每小时"], ["0 0 * * *", "Daily at midnight", "每天零点"], ["0 9 * * 1-5", "Weekdays 09:00", "工作日 09:00"], ["0 0 * * 0", "Sundays", "每周日"], ["0 0 1 * *", "Monthly", "每月 1 号"], ["@yearly", "Yearly", "每年"]];
export function CronTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse(), zh = locale === "zh";
  const [expr, setExpr] = useState("0 9 * * 1-5");
  const [caret, setCaret] = useState(-1);
  const [now] = useState(() => Date.now());
  const parsed = useMemo(() => { try { return { ok: true as const, cron: parseCron(expr) }; } catch (e) { return { ok: false as const, error: (e as Error).message, field: e instanceof CronError ? e.field : -1 }; } }, [expr]);
  const runs = useMemo(() => parsed.ok ? nextRuns(parsed.cron, new Date(now), 5) : [], [parsed, now]);
  const raw = expr.trim().split(/\s+/);
  const activeField = caret < 0 || expr.trim().startsWith("@") ? -1 : expr.slice(0, caret).trimStart().split(/\s+/).length - 1;
  const trackCaret = (el: HTMLInputElement) => setCaret(el.selectionStart ?? -1);
  const zone = localZone();
  return <Shell locale={locale}>
    <input className="dk-cron-input" value={expr} spellCheck={false} aria-label={tr("Cron expression", "Cron 表达式")} onChange={e => { setExpr(e.target.value); trackCaret(e.target); used(); }} onSelect={e => trackCaret(e.currentTarget)} onKeyUp={e => trackCaret(e.currentTarget)} onClick={e => trackCaret(e.currentTarget)} onBlur={() => setCaret(-1)}/>
    <div className="dk-cron-fields" aria-hidden="true">{FIELD_NAMES.map(([en, cn], i) => {
      const value = parsed.ok ? parsed.cron.fields[i].raw : raw[i] ?? "";
      return <div key={en} className={`${activeField === i ? "is-active" : ""} ${!parsed.ok && parsed.field === i ? "is-error" : ""}`}>
        <b>{value || "·"}</b><small>{zh ? cn : en} {CRON_LIMITS[i][0]}–{i === 4 ? "6" : CRON_LIMITS[i][1]}</small>
        {parsed.ok && <em>{fieldMeaning(parsed.cron, i, zh)}</em>}
      </div>;
    })}</div>
    <div style={{ marginTop: 14 }}>
      {parsed.ok ? <Summary detail={runs[0] ? tr(`next at ${runs[0].toLocaleString(intlLocale(locale))}`, `下次：${runs[0].toLocaleString(intlLocale(locale))}`) : tr("No run in the next 5 years", "未来 5 年内不会运行")}>“{describeCron(parsed.cron, zh)}”</Summary> : <ErrorNote message={parsed.field >= 0 ? `${tr(FIELD_NAMES[parsed.field][0], FIELD_NAMES[parsed.field][1])}: ${parsed.error}` : parsed.error}/>}
    </div>
    <div className="dk-grid">
      <div className="dk-stack">
        <span className="dk-label">{tr(`Next runs (${zone})`, `接下来的运行时间（${zone}）`)}</span>
        <ul className="dk-list">{runs.map(d => <li key={d.getTime()}><b className="dk-mono">{new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(d)}</b><span>{relativeTime(d.getTime(), now, intlLocale(locale))}</span></li>)}</ul>
        {!runs.length && <p className="dk-hint">—</p>}
        <p className="dk-hint">{tr("Cron daemons use the server's time zone (often UTC), which may differ from yours.", "cron 按服务器时区运行（常为 UTC），可能与你的时区不同。")}</p>
      </div>
      <div className="dk-stack">
        <span className="dk-label">{tr("Examples", "常用示例")}</span>
        <div className="dk-presets">{PRESETS.map(([value, en, cn]) => <button type="button" key={value} title={zh ? cn : en} onClick={() => { setExpr(value); used(); }}>{value} · {zh ? cn : en}</button>)}</div>
        <table className="dk-table"><tbody>
          {([["*", "any value", "任意值"], [",", "list: 1,15", "列表：1,15"], ["-", "range: 1-5", "范围：1-5"], ["/", "step: */15", "步长：*/15"], ["MON", "names for months/weekdays", "月份/星期可用英文缩写"]] as const).map(([sym, en, cn]) => <tr key={sym}><td className="dk-mono"><b>{sym}</b></td><td>{zh ? cn : en}</td></tr>)}
        </tbody></table>
      </div>
    </div>
  </Shell>;
}
