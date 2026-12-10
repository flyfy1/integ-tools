import { useEffect, useMemo, useState } from "react";
import type { Locale } from "../i18n";
import { copy } from "../i18n";
import { devExamples } from "../toolExamples";
import { FORBIDDEN_IN_BROWSER, HTTP_STATUS_LIST, MIME_LIST, SECURITY_HEADERS, STATUS_CLASSES, curlToFetch, directives, parseCurl, parseHeaders, parseUaDetails, searchMime, searchStatuses } from "./web.ts";
import { formatBytes } from "./encoding.ts";
import { CopyButton, ErrorNote, Field, FileDrop, Rows, Seg, Shell, Summary, useToolUse, useTr } from "./ui";

const CURL_EXAMPLE = `curl 'https://api.example.com/v1/users?limit=10' \\
  -H 'Authorization: Bearer YOUR_TOKEN' \\
  -H 'Content-Type: application/json' \\
  --data-raw '{"name":"Ada","role":"admin"}'`;

export function CurlTool({ locale }: { locale: Locale }) {
  const t = copy[locale], tr = useTr(locale), used = useToolUse();
  const [input, setInput] = useState(CURL_EXAMPLE);
  const [style, setStyle] = useState<"await" | "then">("await");
  const parsed = useMemo(() => { try { return { ok: true as const, req: parseCurl(input) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [input]);
  const code = parsed.ok ? curlToFetch(parsed.req, style) : "";
  const notes: string[] = [];
  if (parsed.ok) {
    const req = parsed.req, names = req.headers.map(([n]) => n.toLowerCase());
    if (req.notes.includes("insecure")) notes.push(tr("-k/--insecure has no fetch equivalent: browsers always verify TLS certificates.", "-k/--insecure 在 fetch 中没有对应项：浏览器总会校验 TLS 证书。"));
    if (req.notes.includes("proxy")) notes.push(tr("Proxies (-x) are set by the system or an agent library, not by fetch.", "代理（-x）需由系统或 agent 库设置，fetch 无此选项。"));
    for (const n of req.notes.filter(x => x.startsWith("file:"))) notes.push(tr(`The body reads the file “${n.slice(5)}”: load it yourself (e.g. a File input or fs.readFile).`, `请求体读取了文件“${n.slice(5)}”：需要自行读取（如文件选择框或 fs.readFile）。`));
    if (req.form?.some(([, , file]) => file)) notes.push(tr("File fields use fileInput.files[0] as a placeholder.", "文件字段用 fileInput.files[0] 作为占位。"));
    const forbidden = names.filter(n => FORBIDDEN_IN_BROWSER.includes(n));
    if (forbidden.length) notes.push(tr(`Browsers silently drop ${forbidden.join(", ")} — this works in Node 18+, Deno and Bun, not in page scripts.`, `浏览器会忽略 ${forbidden.join("、")}：在 Node 18+、Deno、Bun 中可用，网页脚本中无效。`));
    if (names.some(n => n === "authorization" || n === "cookie")) notes.push(tr("This request contains credentials. They stayed in your browser — redact them before sharing the code.", "此请求包含凭据。它们只留在你的浏览器里；分享代码前请先打码。"));
  }
  return <Shell locale={locale}>
    <div className="dk-grid">
      <div className="dk-stack">
        <Field label={tr("curl command", "curl 命令")}><textarea value={input} spellCheck={false} style={{ minHeight: 220 }} onChange={e => { setInput(e.target.value); used(); }}/></Field>
        <p className="dk-hint">{tr("Tip: in browser DevTools → Network, right-click a request → Copy → Copy as cURL (bash).", "提示：在浏览器开发者工具 → 网络中，右键请求 → 复制 → 以 cURL (bash) 格式复制。")}</p>
      </div>
      <div className="dk-stack">
        {parsed.ok ? <Summary detail={`${parsed.req.headers.length} ${tr("headers", "个请求头")}${parsed.req.json !== undefined ? tr(" · JSON body", " · JSON 请求体") : parsed.req.form ? tr(" · multipart form", " · multipart 表单") : parsed.req.body !== undefined ? tr(" · body", " · 请求体") : ""}`}><span className="dk-mono">{parsed.req.method}</span> {parsed.req.url}</Summary> : <ErrorNote message={parsed.error}/>}
        <div className="dk-toolbar"><Seg label={tr("Code style", "代码风格")} value={style} onChange={setStyle} options={[["await", "async / await"], ["then", ".then()"]]}/><span className="dk-spacer"/><CopyButton text={code} locale={locale}/></div>
        <pre className="dk-code" aria-label={t.output}>{code}</pre>
        {notes.length > 0 && <ul className="dk-list">{notes.map(n => <li key={n}><span>⚠ {n}</span></li>)}</ul>}
      </div>
    </div>
  </Shell>;
}

const HEADER_INFO: Record<string, [string, string]> = {
  "content-type": ["Media type of the body, e.g. application/json; charset=utf-8.", "消息体的媒体类型，例如 application/json; charset=utf-8。"],
  "content-length": ["Body size in bytes.", "消息体大小（字节）。"],
  "content-encoding": ["Compression applied to the body (gzip, br, zstd).", "消息体的压缩方式（gzip、br、zstd）。"],
  "content-disposition": ["Show inline or download as a file (with filename).", "内联显示或作为附件下载（含文件名）。"],
  "cache-control": ["Caching rules for browsers and CDNs (max-age, no-store, private…).", "浏览器与 CDN 的缓存规则（max-age、no-store、private 等）。"],
  "etag": ["Version identifier for conditional requests (If-None-Match).", "资源版本标识，用于条件请求（If-None-Match）。"],
  "last-modified": ["When the resource last changed (If-Modified-Since).", "资源最后修改时间（配合 If-Modified-Since）。"],
  "expires": ["Legacy absolute expiry; Cache-Control max-age wins.", "旧式绝对过期时间；Cache-Control 的 max-age 优先。"],
  "age": ["Seconds the response has been in a shared cache.", "响应在共享缓存中已存放的秒数。"],
  "vary": ["Request headers that change the response (cache key).", "会影响响应内容的请求头（缓存键）。"],
  "set-cookie": ["Stores a cookie; check Secure, HttpOnly and SameSite.", "设置 Cookie；注意 Secure、HttpOnly、SameSite。"],
  "cookie": ["Cookies sent by the client.", "客户端发送的 Cookie。"],
  "location": ["Redirect target or URL of a created resource.", "重定向目标，或新建资源的地址。"],
  "server": ["Server software; consider hiding versions.", "服务器软件；建议隐藏版本号。"],
  "date": ["When the message was generated.", "消息生成时间。"],
  "authorization": ["Credentials (Bearer token, Basic auth…). Keep it secret.", "身份凭据（Bearer 令牌、Basic 认证等），注意保密。"],
  "www-authenticate": ["How to authenticate (sent with 401).", "认证方式说明（随 401 返回）。"],
  "accept": ["Media types the client accepts.", "客户端可接受的媒体类型。"],
  "accept-encoding": ["Compression the client understands.", "客户端支持的压缩方式。"],
  "accept-language": ["Preferred languages.", "偏好的语言。"],
  "user-agent": ["Client software identifier.", "客户端软件标识。"],
  "referer": ["Page that linked to this request.", "发起请求的来源页面。"],
  "origin": ["Origin of a cross-site or POST request.", "跨站或 POST 请求的来源。"],
  "host": ["Target host (required in HTTP/1.1).", "目标主机（HTTP/1.1 必需）。"],
  "access-control-allow-origin": ["CORS: which origins may read the response.", "CORS：允许哪些来源读取响应。"],
  "access-control-allow-methods": ["CORS: methods allowed in cross-origin requests.", "CORS：允许跨域使用的方法。"],
  "access-control-allow-headers": ["CORS: request headers allowed cross-origin.", "CORS：允许跨域携带的请求头。"],
  "access-control-allow-credentials": ["CORS: whether cookies/credentials are allowed.", "CORS：是否允许携带 Cookie/凭据。"],
  "strict-transport-security": ["HSTS: browsers use HTTPS only, for max-age seconds.", "HSTS：在 max-age 秒内浏览器只用 HTTPS。"],
  "content-security-policy": ["CSP: which sources may load scripts, styles, frames…", "CSP：限制脚本、样式、iframe 等可加载的来源。"],
  "x-content-type-options": ["nosniff stops browsers guessing content types.", "nosniff 禁止浏览器猜测内容类型。"],
  "x-frame-options": ["Clickjacking protection (DENY / SAMEORIGIN).", "防点击劫持（DENY / SAMEORIGIN）。"],
  "referrer-policy": ["How much of the URL is sent as Referer.", "控制 Referer 中发送多少 URL 信息。"],
  "permissions-policy": ["Turns browser features (camera, geolocation…) on or off.", "开启或关闭浏览器功能（摄像头、定位等）。"],
  "retry-after": ["When to retry (with 429 or 503).", "多久后重试（随 429/503）。"],
  "x-ratelimit-remaining": ["Requests left in the current rate-limit window.", "当前限流窗口剩余请求数。"],
  "connection": ["Connection handling (keep-alive / close).", "连接处理方式（keep-alive / close）。"],
  "transfer-encoding": ["chunked: body sent in pieces without Content-Length.", "chunked：分块发送，无需 Content-Length。"],
  "x-forwarded-for": ["Client IP chain added by proxies.", "代理添加的客户端 IP 链。"],
  "if-none-match": ["Conditional request: send only if the ETag changed.", "条件请求：ETag 变化时才返回内容。"],
};
const titleCase = (name: string) => name.toLowerCase().replace(/(^|-)([a-z])/g, (_, dash, c) => dash + c.toUpperCase());
export function HeadersTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse(), zh = locale === "zh";
  const [input, setInput] = useState(devExamples.headers || "");
  const parsed = useMemo(() => { try { return { ok: true as const, ...parseHeaders(input) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [input]);
  const names = parsed.ok ? parsed.headers.map(h => h.name.toLowerCase()) : [];
  const count = (name: string) => names.filter(n => n === name).length;
  // The security checklist matters for HTML pages: show it for response dumps and text/html content.
  const isResponse = parsed.ok && (parsed.startLine?.kind === "response" || parsed.headers.some(h => h.name.toLowerCase() === "content-type" && /text\/html/i.test(h.value)) || names.some(n => SECURITY_HEADERS.includes(n)));
  const json = parsed.ok ? JSON.stringify(parsed.headers.reduce<Record<string, string | string[]>>((acc, { name, value }) => { const k = name.toLowerCase(), cur = acc[k]; acc[k] = cur === undefined ? value : Array.isArray(cur) ? [...cur, value] : [cur, value]; return acc; }, {}), null, 2) : "";
  return <Shell locale={locale}>
    <Field label={tr("Raw headers (paste from DevTools or curl -i)", "原始请求/响应头（可从开发者工具或 curl -i 粘贴）")}><textarea value={input} spellCheck={false} onChange={e => { setInput(e.target.value); used(); }}/></Field>
    <div style={{ marginTop: 14 }}>
      {!parsed.ok ? <ErrorNote message={parsed.error}/> : <>
        <Summary detail={parsed.startLine?.text}>{tr(`${parsed.headers.length} headers`, `${parsed.headers.length} 个头部字段`)}{parsed.startLine ? ` · ${parsed.startLine.kind === "response" ? tr("response", "响应") : tr("request", "请求")}` : ""}</Summary>
        <div className="dk-table-wrap" style={{ maxHeight: "none" }}><table className="dk-table dk-headers"><thead><tr><th>{tr("Header", "字段")}</th><th>{tr("Value", "值")}</th></tr></thead>
          <tbody>{parsed.headers.map((h, i) => { const parts = directives(h.name, h.value), info = HEADER_INFO[h.name.toLowerCase()]; return <tr key={i}>
            <td><b className="dk-mono">{titleCase(h.name)}</b>{count(h.name.toLowerCase()) > 1 && h.name.toLowerCase() !== "set-cookie" && <span className="dk-badge warn" style={{ marginLeft: 6 }}>×{count(h.name.toLowerCase())}</span>}{info && <><br/><small style={{ color: "var(--il-muted)" }}>{info[zh ? 1 : 0]}</small></>}</td>
            <td className="dk-mono" style={{ overflowWrap: "anywhere" }}>{parts ? <div className="dk-presets">{parts.map((p, j) => <span key={j} className="dk-badge">{p}</span>)}</div> : h.value}</td>
          </tr>; })}</tbody></table></div>
        <div className="dk-toolbar" style={{ marginTop: 10 }}><CopyButton text={json} locale={locale} label={tr("Copy as JSON", "复制为 JSON")}/></div>
        {isResponse && <>
          <p className="dk-section-title">{tr("Security headers (for HTML responses)", "安全响应头（针对 HTML 页面）")}</p>
          <ul className="dk-list">{SECURITY_HEADERS.map(name => { const present = names.includes(name) || (name === "x-frame-options" && parsed.headers.some(h => h.name.toLowerCase() === "content-security-policy" && /frame-ancestors/.test(h.value))); return <li key={name}><b className="dk-mono">{titleCase(name)}</b><span className={`dk-badge ${present ? "ok" : "warn"}`}>{present ? tr("present", "已设置") : tr("missing", "缺失")}</span></li>; })}</ul>
        </>}
      </>}
    </div>
  </Shell>;
}

export function HttpStatusTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse(), zh = locale === "zh";
  const [query, setQuery] = useState("429");
  const results = useMemo(() => searchStatuses(query), [query]);
  const exact = HTTP_STATUS_LIST.find(s => String(s.code) === query.trim());
  const top = exact || (results.length === 1 ? results[0] : undefined);
  // An exact code shows its whole class below it, so neighbours (e.g. 401 vs 403) are one glance away.
  const shown = top ? HTTP_STATUS_LIST.filter(s => Math.floor(s.code / 100) === Math.floor(top.code / 100)) : results;
  const groups = [1, 2, 3, 4, 5].map(c => [c, shown.filter(s => Math.floor(s.code / 100) === c)] as const).filter(([, list]) => list.length);
  return <Shell locale={locale}>
    <Field label={tr("Code or words (e.g. 404, 5xx, rate limit, 重定向)", "状态码或关键词（如 404、5xx、rate limit、重定向）")}><textarea className="dk-short dk-oneline" rows={1} value={query} spellCheck={false} onChange={e => { setQuery(e.target.value.replace(/\n/g, "")); used(); }}/></Field>
    <div style={{ marginTop: 14 }}>
      {top ? <Summary tone={top.code >= 500 ? "bad" : top.code >= 400 ? "warn" : "ok"} detail={`${STATUS_CLASSES[Math.floor(top.code / 100)][zh ? 1 : 0]} · ${zh ? top.zh : top.en}`}><span className="dk-status-code">{top.code}</span> {top.name}{zh ? ` · ${top.zhName}` : ""}</Summary>
        : <Summary tone={results.length ? "ok" : "muted"}>{tr(`${results.length} matching status codes`, `匹配到 ${results.length} 个状态码`)}</Summary>}
      {top && <p className="dk-hint"><a href={`https://developer.mozilla.org/${zh ? "zh-CN" : "en-US"}/docs/Web/HTTP/Status/${top.code}`} target="_blank" rel="noopener noreferrer">MDN: {top.code} {top.name} ↗</a></p>}
    </div>
    {groups.map(([c, list]) => <div key={c}>
      <p className="dk-status-group">{c}xx · {STATUS_CLASSES[c][zh ? 1 : 0]}</p>
      <ul className="dk-list">{list.map(s => <li key={s.code} style={s.code === top?.code ? { background: "var(--il-subtle)" } : undefined}>
        <button type="button" className="dk-linkish" onClick={() => setQuery(String(s.code))}><b className="dk-status-code">{s.code}</b> {s.name}{zh ? ` · ${s.zhName}` : ""}</button>
        <span>{zh ? s.zh : s.en}</span>
      </li>)}</ul>
    </div>)}
  </Shell>;
}

export function MimeTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse();
  const [query, setQuery] = useState("report.json");
  const [file, setFile] = useState<{ name: string; type: string; size: number } | null>(null);
  const results = useMemo(() => searchMime(query), [query]);
  const q = query.trim().toLowerCase(), ext = q.includes("/") ? "" : q.replace(/^.*\./, "");
  const exact = results.filter(([e, type]) => e === ext || type === q);
  return <Shell locale={locale}>
    <Field label={tr("File name, extension or MIME type", "文件名、扩展名或 MIME 类型")}><textarea className="dk-short dk-oneline" rows={1} value={query} spellCheck={false} onChange={e => { setQuery(e.target.value.replace(/\n/g, "")); used(); }}/></Field>
    <div style={{ marginTop: 10 }}><FileDrop label={file ? `${file.name} · ${formatBytes(file.size)}` : tr("Or drop a file to see the type your browser reports", "或拖入文件，查看浏览器识别的类型")} hint={tr("Only the name and type are read; nothing is uploaded.", "只读取文件名和类型，不会上传。")} onFile={f => { setFile({ name: f.name, type: f.type, size: f.size }); setQuery(f.name); used(); }}/></div>
    <div style={{ marginTop: 14 }}>
      {file && <p className="dk-hint">{tr("Browser-reported type:", "浏览器报告的类型：")} <b className="dk-mono">{file.type || tr("(empty — unknown to the OS)", "（空，系统未识别）")}</b></p>}
      {exact.length ? <Summary detail={q.includes("/") ? tr(`Extensions: ${exact.map(([e]) => `.${e}`).join(", ")}`, `扩展名：${exact.map(([e]) => `.${e}`).join("、")}`) : `Content-Type: ${exact[0][1]}`}>{q.includes("/") ? q : `.${ext} → ${exact[0][1]}`}</Summary>
        : <Summary tone={results.length ? "ok" : "muted"}>{results.length ? tr(`${results.length} matches`, `${results.length} 个匹配`) : tr("Unknown — servers usually fall back to application/octet-stream", "未知类型：服务器通常回退为 application/octet-stream")}</Summary>}
      <div className="dk-table-wrap"><table className="dk-table"><thead><tr><th>{tr("Extension", "扩展名")}</th><th>MIME</th><th/></tr></thead>
        <tbody>{results.slice(0, 200).map(([e, type]) => <tr key={e}><td className="dk-mono">.{e}</td><td className="dk-mono">{type}</td><td style={{ width: "1%" }}><CopyButton text={type} locale={locale}/></td></tr>)}</tbody></table></div>
      <p className="dk-hint">{tr(`${MIME_LIST.length} common types, following IANA registrations and what browsers send.`, `共 ${MIME_LIST.length} 种常见类型，依据 IANA 注册和浏览器实际发送的值。`)}</p>
    </div>
  </Shell>;
}

const UA_SAMPLES: [string, string][] = [
  ["iPhone Safari", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"],
  ["Android Chrome", "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"],
  ["Windows Edge", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0"],
  ["WeChat", "Mozilla/5.0 (Linux; Android 13; V2148A Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36 XWEB/1160065 MMWEBSDK/20231202 MicroMessenger/8.0.47.2560(0x28002F35) WeChat/arm64 Weixin NetType/WIFI Language/zh_CN ABI/arm64"],
  ["Googlebot", "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"],
];
type HintValues = { platform?: string; platformVersion?: string; model?: string; fullVersionList?: { brand: string; version: string }[] };
export function UserAgentTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse();
  const mine = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const [ua, setUa] = useState(mine || UA_SAMPLES[0][1]);
  const [hints, setHints] = useState<HintValues | null>(null);
  useEffect(() => {
    const data = (navigator as unknown as { userAgentData?: { getHighEntropyValues?: (k: string[]) => Promise<HintValues> } }).userAgentData;
    data?.getHighEntropyValues?.(["platform", "platformVersion", "model", "fullVersionList"]).then(setHints, () => {});
  }, []);
  const info = useMemo(() => { try { return { ok: true as const, ...parseUaDetails(ua) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [ua]);
  const isMine = ua === mine && Boolean(hints);
  const win11 = isMine && hints?.platform === "Windows" && Number(hints.platformVersion?.split(".")[0]) >= 13;
  const deviceLabel: Record<string, [string, string]> = { mobile: ["Phone", "手机"], tablet: ["Tablet", "平板"], desktop: ["Desktop", "桌面电脑"], bot: ["Bot / crawler", "爬虫 / 机器人"], unknown: ["Unknown", "未知"] };
  return <Shell locale={locale}>
    <Field label="User-Agent"><textarea className="dk-short" value={ua} spellCheck={false} onChange={e => { setUa(e.target.value); used(); }}/></Field>
    <div className="dk-presets" style={{ marginTop: 8 }}>
      {mine && <button type="button" onClick={() => setUa(mine)}>{tr("My browser", "我的浏览器")}</button>}
      {UA_SAMPLES.map(([label, value]) => <button type="button" key={label} onClick={() => { setUa(value); used(); }}>{label}</button>)}
    </div>
    <div style={{ marginTop: 14 }}>
      {!info.ok ? <ErrorNote message={info.error}/> : <>
        <Summary detail={`${info.os === "Unknown" ? "" : `${info.os}${info.osVersion ? ` ${info.osVersion}` : ""} · `}${deviceLabel[info.device][locale === "zh" ? 1 : 0]}`}>{info.bot ? `🤖 ${info.bot}` : `${info.browser}${info.browserVersion ? ` ${info.browserVersion.split(".")[0]}` : ""}`}</Summary>
        <Rows locale={locale} rows={[
          { label: tr("Browser", "浏览器"), value: `${info.browser}${info.browserVersion ? ` ${info.browserVersion}` : ""}`, mono: false },
          { label: tr("Engine", "内核"), value: info.engine, mono: false, copy: false },
          { label: tr("Operating system", "操作系统"), value: `${info.os}${win11 ? " 11" : info.osVersion ? ` ${info.osVersion}` : ""}`, mono: false, hint: info.os === "Windows" && info.osVersion === "10 or 11" && !win11 ? tr("Windows 11 still reports “Windows NT 10.0”; only Client Hints can tell them apart.", "Windows 11 仍报告“Windows NT 10.0”，只有 Client Hints 能区分。") : info.os === "macOS" && info.osVersion === "10.15.7" ? tr("Browsers freeze macOS at 10.15.7 in the UA; the real version may be newer.", "浏览器在 UA 中把 macOS 固定为 10.15.7，实际版本可能更新。") : undefined },
          { label: tr("Device", "设备"), value: `${deviceLabel[info.device][locale === "zh" ? 1 : 0]}${info.model ? ` · ${info.model}` : ""}`, mono: false, copy: false },
          ...(info.bot ? [{ label: tr("Bot", "爬虫"), value: info.bot, mono: false, hint: tr("User-Agents are easy to fake; verify crawlers by reverse DNS or published IP ranges.", "User-Agent 很容易伪造；请用反向 DNS 或官方 IP 段核实爬虫。") }] : []),
          ...(isMine && hints ? [{ label: tr("Client Hints (this browser)", "Client Hints（本浏览器）"), value: [hints.platform && `${hints.platform} ${hints.platformVersion || ""}`.trim(), hints.model, hints.fullVersionList?.filter(b => !/Not.?A.?Brand/i.test(b.brand)).map(b => `${b.brand} ${b.version}`).join(", ")].filter(Boolean).join(" · "), mono: false, hint: tr("More precise than the UA string; read locally via navigator.userAgentData.", "比 UA 字符串更准确；通过 navigator.userAgentData 在本地读取。") }] : []),
        ]}/>
      </>}
    </div>
  </Shell>;
}
