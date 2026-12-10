/** cURL → fetch, HTTP headers, status codes, MIME types and User-Agent parsing. Pure functions. */
import { base64Encode, utf8 } from "./encoding.ts";

// ---------- cURL ----------
/** Splits a shell command like bash would for the quoting curl commands use ('…', "…", $'…', \ line continuations, ^ on Windows). */
export function shellTokens(command: string): string[] {
  const text = command.replace(/\\\r?\n/g, " ").replace(/\^\r?\n/g, " ");
  const tokens: string[] = [];
  let current = "", inToken = false, i = 0;
  const push = () => { if (inToken) tokens.push(current); current = ""; inToken = false; };
  while (i < text.length) {
    const c = text[i];
    if (/\s/.test(c)) { push(); i++; continue; }
    inToken = true;
    if (c === "'") { const end = text.indexOf("'", i + 1); if (end < 0) throw new Error("Unclosed single quote."); current += text.slice(i + 1, end); i = end + 1; continue; }
    if (c === "$" && text[i + 1] === "'") {
      i += 2;
      while (i < text.length && text[i] !== "'") {
        if (text[i] === "\\" && i + 1 < text.length) { const n = text[i + 1]; current += ({ n: "\n", t: "\t", r: "\r", "'": "'", "\\": "\\", '"': '"' } as Record<string, string>)[n] ?? `\\${n}`; i += 2; }
        else current += text[i++];
      }
      if (i >= text.length) throw new Error("Unclosed $'…' quote.");
      i++; continue;
    }
    if (c === '"') {
      i++;
      while (i < text.length && text[i] !== '"') { if (text[i] === "\\" && /["\\$`]/.test(text[i + 1] ?? "")) { current += text[i + 1]; i += 2; } else current += text[i++]; }
      if (i >= text.length) throw new Error("Unclosed double quote.");
      i++; continue;
    }
    if (c === "\\" && i + 1 < text.length) { current += text[i + 1]; i += 2; continue; }
    current += c; i++;
  }
  push();
  return tokens;
}

export type CurlRequest = { url: string; method: string; headers: [string, string][]; body?: string; json?: unknown; form?: [string, string, boolean][]; notes: string[] };
const WITH_VALUE = new Set(["-X", "--request", "-H", "--header", "-d", "--data", "--data-raw", "--data-ascii", "--data-binary", "--data-urlencode", "--json", "-F", "--form", "--form-string", "-u", "--user", "-b", "--cookie", "-A", "--user-agent", "-e", "--referer", "--url", "-o", "--output", "-m", "--max-time", "--connect-timeout", "-x", "--proxy", "--retry", "-w", "--write-out", "-c", "--cookie-jar", "--cacert", "--cert", "--key", "-E", "-T", "--upload-file", "-r", "--range", "--oauth2-bearer"]);
const SHORT_WITH_VALUE = new Set(["X", "H", "d", "F", "u", "b", "A", "e", "o", "m", "x", "w", "c", "E", "T", "r"]);

/** Parses the curl options people paste from browser devtools and API docs. */
export function parseCurl(command: string): CurlRequest {
  const tokens = shellTokens(command.trim());
  if (tokens[0] !== "curl") { if (!tokens.length) throw new Error("Paste a curl command."); if (!/^curl(\.exe)?$/i.test(tokens[0])) throw new Error("The command should start with curl."); }
  const args: [string, string | undefined][] = [];
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.startsWith("--")) { const eq = t.indexOf("="); if (eq > 0 && WITH_VALUE.has(t.slice(0, eq))) { args.push([t.slice(0, eq), t.slice(eq + 1)]); continue; } args.push([t, WITH_VALUE.has(t) ? tokens[++i] : undefined]); continue; }
    if (t.startsWith("-") && t.length > 1) {
      // Bundled short flags: -sSL, -XPOST, -H'Accept: x'
      for (let j = 1; j < t.length; j++) {
        const flag = t[j];
        if (SHORT_WITH_VALUE.has(flag)) { const rest = t.slice(j + 1); args.push([`-${flag}`, rest || tokens[++i]]); break; }
        args.push([`-${flag}`, undefined]);
      }
      continue;
    }
    args.push(["", t]);
  }
  const req: CurlRequest = { url: "", method: "", headers: [], notes: [] };
  const data: string[] = [];
  let get = false, head = false;
  const header = (name: string, value: string) => { const i = req.headers.findIndex(([n]) => n.toLowerCase() === name.toLowerCase()); if (i >= 0) req.headers.splice(i, 1); req.headers.push([name, value]); };
  for (const [flag, value = ""] of args) {
    switch (flag) {
      case "": case "--url": if (!req.url) req.url = value; break;
      case "-X": case "--request": req.method = value.toUpperCase(); break;
      case "-H": case "--header": { const i = value.indexOf(":"); if (i > 0) { const v = value.slice(i + 1).trim(); if (v) req.headers.push([value.slice(0, i).trim(), v]); } break; }
      case "-d": case "--data": case "--data-ascii": case "--data-binary": case "--data-raw":
        if (value.startsWith("@") && flag !== "--data-raw") req.notes.push(`file:${value.slice(1)}`);
        data.push(flag === "--data-binary" || flag === "--data-raw" ? value : value.replace(/[\r\n]/g, "")); break;
      case "--data-urlencode": { const i = value.indexOf("="); data.push(i < 0 ? encodeURIComponent(value) : `${value.slice(0, i)}${i ? "=" : ""}${encodeURIComponent(value.slice(i + 1))}`.replace(/^=/, "")); break; }
      case "--json": data.push(value); header("Content-Type", "application/json"); header("Accept", "application/json"); break;
      case "-F": case "--form": case "--form-string": { const i = value.indexOf("="); const name = value.slice(0, i), v = value.slice(i + 1); const file = flag !== "--form-string" && v.startsWith("@"); (req.form ||= []).push([name, file ? v.slice(1).split(";")[0] : v, file]); break; }
      case "-u": case "--user": header("Authorization", `Basic ${base64Encode(utf8(value.includes(":") ? value : `${value}:`))}`); break;
      case "--oauth2-bearer": header("Authorization", `Bearer ${value}`); break;
      case "-b": case "--cookie": if (value.includes("=")) header("Cookie", value); else req.notes.push("cookie-file"); break;
      case "-A": case "--user-agent": header("User-Agent", value); break;
      case "-e": case "--referer": header("Referer", value); break;
      case "-G": case "--get": get = true; break;
      case "-I": case "--head": head = true; break;
      case "-k": case "--insecure": req.notes.push("insecure"); break;
      case "-x": case "--proxy": req.notes.push("proxy"); break;
      case "-T": case "--upload-file": req.notes.push(`file:${value}`); req.method ||= "PUT"; break;
      default: break;
    }
  }
  if (!req.url) throw new Error("No URL found in the curl command.");
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(req.url)) req.url = `http://${req.url}`;
  if (get && data.length) { req.url += (req.url.includes("?") ? "&" : "?") + data.join("&"); data.length = 0; }
  if (data.length) {
    req.body = data.join("&");
    if (!req.headers.some(([n]) => n.toLowerCase() === "content-type")) req.headers.push(["Content-Type", "application/x-www-form-urlencoded"]);
    const type = req.headers.find(([n]) => n.toLowerCase() === "content-type")?.[1] || "";
    if (/json/i.test(type)) { try { req.json = JSON.parse(req.body); } catch { /* keep the raw string */ } }
  }
  req.method ||= head ? "HEAD" : req.body !== undefined || req.form ? "POST" : "GET";
  return req;
}
/** Browser fetch refuses to set these; Node/Deno/Bun allow them. */
export const FORBIDDEN_IN_BROWSER = ["cookie", "user-agent", "referer", "host", "origin", "content-length", "connection", "accept-encoding"];

export function curlToFetch(req: CurlRequest, style: "await" | "then" = "await"): string {
  const q = (s: string) => JSON.stringify(s);
  const lines: string[] = [];
  if (req.form) {
    lines.push("const form = new FormData();");
    for (const [name, value, file] of req.form) lines.push(file ? `form.append(${q(name)}, fileInput.files[0]); // ${value}` : `form.append(${q(name)}, ${q(value)});`);
    lines.push("");
  }
  const opts: string[] = [];
  if (req.method !== "GET") opts.push(`  method: ${q(req.method)},`);
  const headers = req.form ? req.headers.filter(([n]) => n.toLowerCase() !== "content-type") : req.headers;
  if (headers.length) opts.push(`  headers: {\n${headers.map(([n, v]) => `    ${q(n)}: ${q(v)},`).join("\n")}\n  },`);
  if (req.form) opts.push("  body: form,");
  else if (req.json !== undefined) opts.push(`  body: JSON.stringify(${JSON.stringify(req.json, null, 2).replace(/\n/g, "\n  ")}),`);
  else if (req.body !== undefined) opts.push(`  body: ${q(req.body)},`);
  const call = `fetch(${q(req.url)}${opts.length ? `, {\n${opts.join("\n")}\n}` : ""})`;
  const wantsJson = req.headers.some(([n, v]) => n.toLowerCase() === "accept" && /json/.test(v)) || req.json !== undefined;
  const reader = req.method === "HEAD" ? "" : wantsJson ? "json" : "text";
  if (style === "then") {
    lines.push(`${call}\n  .then(response => {\n    if (!response.ok) throw new Error(\`HTTP \${response.status}\`);${reader ? `\n    return response.${reader}();\n  })\n  .then(data => console.log(data))` : "\n    console.log(response.status);\n  })"}\n  .catch(console.error);`);
  } else {
    lines.push(`const response = await ${call};`);
    lines.push("if (!response.ok) throw new Error(`HTTP ${response.status}`);");
    if (reader) lines.push(`const data = await response.${reader}();`, "console.log(data);");
  }
  return lines.join("\n");
}

// ---------- HTTP headers ----------
export type ParsedHeaders = { startLine?: { kind: "request" | "response"; text: string; status?: number }; headers: { name: string; value: string }[] };
export function parseHeaders(text: string): ParsedHeaders {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const result: ParsedHeaders = { headers: [] };
  for (const line of lines) {
    if (!line.trim()) continue;
    if (!result.headers.length && !result.startLine) {
      const res = line.match(/^HTTP\/[\d.]+\s+(\d{3})/i);
      if (res) { result.startLine = { kind: "response", text: line.trim(), status: Number(res[1]) }; continue; }
      if (/^[A-Z]+\s+\S+\s+HTTP\/[\d.]+$/.test(line.trim())) { result.startLine = { kind: "request", text: line.trim() }; continue; }
    }
    if (/^[ \t]/.test(line) && result.headers.length) { result.headers[result.headers.length - 1].value += ` ${line.trim()}`; continue; }
    const i = line.indexOf(":");
    if (i <= 0) throw new Error(`Line “${line.slice(0, 40)}” has no “Name: value” colon.`);
    result.headers.push({ name: line.slice(0, i).trim(), value: line.slice(i + 1).trim() });
  }
  return result;
}
/** Splits Cache-Control / Set-Cookie / Content-Type style values into their directives. */
export function directives(name: string, value: string): string[] | null {
  const separator: Record<string, string> = { "cache-control": ",", "permissions-policy": ",", "strict-transport-security": ";", "content-security-policy": ";", "set-cookie": ";", "content-type": ";", "content-disposition": ";" };
  const sep = separator[name.toLowerCase()];
  if (!sep) return null;
  const parts = value.split(sep).map(x => x.trim()).filter(Boolean);
  return parts.length > 1 ? parts : null;
}
export const SECURITY_HEADERS = ["strict-transport-security", "content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy"];

// ---------- HTTP status codes ----------
export type HttpStatus = { code: number; name: string; en: string; zh: string; zhName: string };
const S = (code: number, name: string, zhName: string, en: string, zh: string): HttpStatus => ({ code, name, zhName, en, zh });
export const HTTP_STATUS_LIST: HttpStatus[] = [
  S(100, "Continue", "继续", "The server got the request headers; the client may send the body.", "服务器已收到请求头，客户端可以继续发送请求体。"),
  S(101, "Switching Protocols", "切换协议", "The server is switching protocols, e.g. to WebSocket.", "服务器同意切换协议，例如升级到 WebSocket。"),
  S(103, "Early Hints", "早期提示", "Preliminary Link headers so the browser can preload while the response is prepared.", "在正式响应前先发送 Link 头，让浏览器提前预加载资源。"),
  S(200, "OK", "成功", "The request succeeded.", "请求成功。"),
  S(201, "Created", "已创建", "A new resource was created, usually after POST or PUT; see the Location header.", "已创建新资源（通常是 POST/PUT 之后），位置见 Location 头。"),
  S(202, "Accepted", "已接受", "The request was accepted for processing, which has not finished yet.", "请求已接受，但处理尚未完成（异步任务）。"),
  S(203, "Non-Authoritative Information", "非权威信息", "The returned metadata was modified by a proxy.", "返回的元信息经过代理修改，并非来自源服务器。"),
  S(204, "No Content", "无内容", "Success with no response body, common for DELETE or PUT.", "成功但没有响应体，常见于 DELETE 或 PUT。"),
  S(205, "Reset Content", "重置内容", "Success; the client should reset the form or view.", "成功；客户端应重置表单或视图。"),
  S(206, "Partial Content", "部分内容", "Only the requested byte range is returned (Range requests, resumable downloads).", "只返回请求的字节范围（Range 请求、断点续传）。"),
  S(207, "Multi-Status", "多状态", "WebDAV: the body contains several status codes.", "WebDAV：响应体包含多个操作的状态。"),
  S(300, "Multiple Choices", "多种选择", "Several representations are available.", "资源有多个可选表示。"),
  S(301, "Moved Permanently", "永久移动", "The resource has a new permanent URL; browsers and search engines update links.", "资源永久迁移到新 URL；浏览器和搜索引擎会更新链接。"),
  S(302, "Found", "临时重定向", "Temporary redirect; clients often switch POST to GET.", "临时重定向；客户端常把 POST 改成 GET。"),
  S(303, "See Other", "参见其他", "Fetch the result from another URL with GET (after a form POST).", "请用 GET 到另一个 URL 获取结果（常用于表单提交后）。"),
  S(304, "Not Modified", "未修改", "The cached copy is still valid (conditional request).", "缓存仍然有效（条件请求命中）。"),
  S(307, "Temporary Redirect", "临时重定向（保留方法）", "Temporary redirect that keeps the method and body.", "临时重定向，且保留原请求方法和请求体。"),
  S(308, "Permanent Redirect", "永久重定向（保留方法）", "Permanent redirect that keeps the method and body.", "永久重定向，且保留原请求方法和请求体。"),
  S(400, "Bad Request", "错误请求", "The server cannot process the request: malformed syntax, invalid JSON or parameters.", "请求有误：语法错误、JSON 无效或参数不对。"),
  S(401, "Unauthorized", "未认证", "Authentication is missing or invalid; send valid credentials (see WWW-Authenticate).", "缺少或无效的身份认证，需要提供有效凭据（见 WWW-Authenticate）。"),
  S(402, "Payment Required", "需要付款", "Reserved; some APIs use it when a plan or quota requires payment.", "保留状态；部分 API 用它表示需要付费或额度不足。"),
  S(403, "Forbidden", "禁止访问", "The server understood who you are but refuses access.", "服务器知道你是谁，但拒绝访问（权限不足）。"),
  S(404, "Not Found", "未找到", "No resource exists at this URL (or it is hidden).", "该 URL 下没有资源（或被刻意隐藏）。"),
  S(405, "Method Not Allowed", "方法不允许", "The HTTP method is not supported for this URL; see the Allow header.", "该 URL 不支持此 HTTP 方法，可用方法见 Allow 头。"),
  S(406, "Not Acceptable", "不可接受", "No representation matches the Accept headers.", "没有符合 Accept 请求头的内容格式。"),
  S(407, "Proxy Authentication Required", "需要代理认证", "Authenticate with the proxy first.", "需要先通过代理服务器认证。"),
  S(408, "Request Timeout", "请求超时", "The server timed out waiting for the request.", "服务器等待请求超时。"),
  S(409, "Conflict", "冲突", "The request conflicts with the current state, e.g. an edit conflict or duplicate.", "请求与资源当前状态冲突，例如编辑冲突或重复创建。"),
  S(410, "Gone", "已删除", "The resource was removed permanently.", "资源已被永久删除。"),
  S(411, "Length Required", "需要长度", "A Content-Length header is required.", "需要 Content-Length 请求头。"),
  S(412, "Precondition Failed", "前提条件失败", "A conditional header (If-Match etc.) did not match.", "条件请求头（如 If-Match）不满足。"),
  S(413, "Content Too Large", "请求体过大", "The request body exceeds the server's limit.", "请求体超过服务器限制。"),
  S(414, "URI Too Long", "URI 过长", "The URL is longer than the server will accept.", "URL 太长，服务器不接受。"),
  S(415, "Unsupported Media Type", "不支持的媒体类型", "The Content-Type of the body is not supported.", "请求体的 Content-Type 不受支持。"),
  S(416, "Range Not Satisfiable", "范围无法满足", "The requested byte range is outside the resource.", "请求的字节范围超出资源大小。"),
  S(417, "Expectation Failed", "预期失败", "The Expect header cannot be met.", "无法满足 Expect 请求头。"),
  S(418, "I'm a teapot", "我是茶壶", "An April Fools' joke from RFC 2324; some servers use it to refuse requests.", "RFC 2324 的愚人节玩笑，有些服务用它拒绝请求。"),
  S(421, "Misdirected Request", "错误定向请求", "The request reached a server that cannot answer for this host.", "请求被发到了无法处理该主机名的服务器。"),
  S(422, "Unprocessable Content", "无法处理的内容", "Well-formed but semantically invalid, e.g. failed validation.", "格式正确但语义无效，例如字段校验失败。"),
  S(423, "Locked", "已锁定", "WebDAV: the resource is locked.", "WebDAV：资源被锁定。"),
  S(424, "Failed Dependency", "依赖失败", "WebDAV: a previous request this depends on failed.", "WebDAV：所依赖的前一个请求失败。"),
  S(425, "Too Early", "太早", "The server will not process a request that might be replayed (TLS early data).", "服务器拒绝处理可能被重放的请求（TLS 早期数据）。"),
  S(426, "Upgrade Required", "需要升级", "Switch to another protocol, see the Upgrade header.", "需要切换到其他协议，见 Upgrade 头。"),
  S(428, "Precondition Required", "需要前提条件", "The request must be conditional (to avoid lost updates).", "请求必须带条件头（避免覆盖他人修改）。"),
  S(429, "Too Many Requests", "请求过多", "Rate limited; wait and retry (see Retry-After).", "触发限流，请稍后重试（见 Retry-After）。"),
  S(431, "Request Header Fields Too Large", "请求头过大", "Headers (often cookies) are too large.", "请求头太大（常见原因是 Cookie 过多）。"),
  S(451, "Unavailable For Legal Reasons", "因法律原因不可用", "Blocked for legal reasons, such as a court order.", "因法律原因（如法院命令）无法提供。"),
  S(500, "Internal Server Error", "服务器内部错误", "An unexpected error on the server; check its logs.", "服务器发生意外错误，请查看服务器日志。"),
  S(501, "Not Implemented", "未实现", "The server does not support this functionality or method.", "服务器不支持此功能或方法。"),
  S(502, "Bad Gateway", "网关错误", "A proxy or gateway got an invalid response from the upstream server.", "代理或网关从上游服务器收到无效响应。"),
  S(503, "Service Unavailable", "服务不可用", "Overloaded or down for maintenance; may include Retry-After.", "服务器过载或维护中，可能带 Retry-After。"),
  S(504, "Gateway Timeout", "网关超时", "A proxy or gateway did not get a response from upstream in time.", "代理或网关等待上游响应超时。"),
  S(505, "HTTP Version Not Supported", "HTTP 版本不受支持", "The HTTP version is not supported.", "服务器不支持该 HTTP 版本。"),
  S(506, "Variant Also Negotiates", "变体协商错误", "Server misconfiguration in content negotiation.", "内容协商配置错误。"),
  S(507, "Insufficient Storage", "存储空间不足", "WebDAV: the server cannot store the representation.", "WebDAV：服务器存储空间不足。"),
  S(508, "Loop Detected", "检测到循环", "WebDAV: an infinite loop was detected.", "WebDAV：检测到无限循环。"),
  S(511, "Network Authentication Required", "需要网络认证", "Log in to the network first (captive portal, e.g. hotel Wi-Fi).", "需要先登录网络（如酒店 Wi-Fi 的认证页）。"),
];
export const STATUS_CLASSES: Record<number, [string, string]> = { 1: ["Informational", "信息"], 2: ["Success", "成功"], 3: ["Redirection", "重定向"], 4: ["Client error", "客户端错误"], 5: ["Server error", "服务器错误"] };
/** Matches by exact code, a pattern like 4xx / 40x, or words in the English or Chinese name/description. */
export function searchStatuses(query: string): HttpStatus[] {
  const q = query.trim().toLowerCase();
  if (!q) return HTTP_STATUS_LIST;
  if (/^[1-5][0-9x]{0,2}$/.test(q)) { const re = new RegExp(`^${q.replace(/x/g, "\\d")}`); return HTTP_STATUS_LIST.filter(s => re.test(String(s.code))); }
  const words = q.split(/\s+/);
  return HTTP_STATUS_LIST.filter(s => words.every(w => `${s.code} ${s.name} ${s.en} ${s.zhName} ${s.zh}`.toLowerCase().includes(w)));
}

// ---------- MIME types ----------
export const MIME_LIST: [string, string][] = [
  ["txt", "text/plain"], ["html", "text/html"], ["htm", "text/html"], ["css", "text/css"], ["js", "text/javascript"], ["mjs", "text/javascript"], ["cjs", "text/javascript"], ["csv", "text/csv"], ["tsv", "text/tab-separated-values"], ["md", "text/markdown"], ["ics", "text/calendar"], ["vtt", "text/vtt"], ["xml", "application/xml"], ["json", "application/json"], ["jsonld", "application/ld+json"], ["map", "application/json"], ["webmanifest", "application/manifest+json"], ["ndjson", "application/x-ndjson"], ["jsonl", "application/jsonl"], ["yaml", "application/yaml"], ["yml", "application/yaml"], ["toml", "application/toml"], ["wasm", "application/wasm"],
  ["pdf", "application/pdf"], ["rtf", "application/rtf"], ["doc", "application/msword"], ["docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"], ["xls", "application/vnd.ms-excel"], ["xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"], ["ppt", "application/vnd.ms-powerpoint"], ["pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"], ["odt", "application/vnd.oasis.opendocument.text"], ["ods", "application/vnd.oasis.opendocument.spreadsheet"], ["epub", "application/epub+zip"],
  ["zip", "application/zip"], ["gz", "application/gzip"], ["tgz", "application/gzip"], ["tar", "application/x-tar"], ["bz2", "application/x-bzip2"], ["xz", "application/x-xz"], ["7z", "application/x-7z-compressed"], ["rar", "application/vnd.rar"], ["jar", "application/java-archive"], ["apk", "application/vnd.android.package-archive"], ["dmg", "application/x-apple-diskimage"], ["exe", "application/vnd.microsoft.portable-executable"], ["msi", "application/x-msi"], ["deb", "application/vnd.debian.binary-package"], ["bin", "application/octet-stream"], ["sh", "application/x-sh"], ["sql", "application/sql"], ["php", "application/x-httpd-php"],
  ["png", "image/png"], ["jpg", "image/jpeg"], ["jpeg", "image/jpeg"], ["gif", "image/gif"], ["webp", "image/webp"], ["avif", "image/avif"], ["svg", "image/svg+xml"], ["ico", "image/vnd.microsoft.icon"], ["bmp", "image/bmp"], ["tif", "image/tiff"], ["tiff", "image/tiff"], ["heic", "image/heic"], ["heif", "image/heif"], ["jxl", "image/jxl"], ["psd", "image/vnd.adobe.photoshop"],
  ["mp3", "audio/mpeg"], ["wav", "audio/wav"], ["ogg", "audio/ogg"], ["oga", "audio/ogg"], ["opus", "audio/opus"], ["m4a", "audio/mp4"], ["aac", "audio/aac"], ["flac", "audio/flac"], ["mid", "audio/midi"], ["weba", "audio/webm"],
  ["mp4", "video/mp4"], ["m4v", "video/mp4"], ["webm", "video/webm"], ["ogv", "video/ogg"], ["mov", "video/quicktime"], ["avi", "video/x-msvideo"], ["mkv", "video/x-matroska"], ["mpeg", "video/mpeg"], ["ts", "video/mp2t"], ["m3u8", "application/vnd.apple.mpegurl"], ["mpd", "application/dash+xml"],
  ["woff", "font/woff"], ["woff2", "font/woff2"], ["ttf", "font/ttf"], ["otf", "font/otf"], ["eot", "application/vnd.ms-fontobject"],
  ["glb", "model/gltf-binary"], ["gltf", "model/gltf+json"], ["stl", "model/stl"], ["usdz", "model/vnd.usdz+zip"],
  ["eml", "message/rfc822"], ["vcf", "text/vcard"], ["gpx", "application/gpx+xml"], ["kml", "application/vnd.google-earth.kml+xml"], ["rss", "application/rss+xml"], ["atom", "application/atom+xml"], ["pem", "application/x-pem-file"], ["crt", "application/x-x509-ca-cert"],
];
/** Finds rows by extension, file name, MIME type or partial text. Exact matches sort first. */
export function searchMime(query: string): [string, string][] {
  const q = query.trim().toLowerCase();
  if (!q) return MIME_LIST;
  const ext = q.includes("/") ? "" : q.replace(/^.*\./, "");
  const exact = MIME_LIST.filter(([e, t]) => e === ext || t === q || t.split(";")[0] === q);
  const partial = MIME_LIST.filter(row => !exact.includes(row) && (row[0].includes(ext || q) || row[1].includes(q)));
  return [...exact, ...partial];
}

// ---------- User-Agent ----------
export type UaDetails = { browser: string; browserVersion: string | null; engine: string; os: string; osVersion: string | null; device: "mobile" | "tablet" | "desktop" | "bot" | "unknown"; model: string | null; bot: string | null };
const BOTS: [RegExp, string][] = [[/Googlebot/i, "Googlebot"], [/bingbot/i, "Bingbot"], [/GPTBot/i, "OpenAI GPTBot"], [/OAI-SearchBot/i, "OpenAI SearchBot"], [/ChatGPT-User/i, "ChatGPT-User"], [/ClaudeBot|Claude-User|Claude-SearchBot/i, "Anthropic ClaudeBot"], [/PerplexityBot/i, "PerplexityBot"], [/Applebot/i, "Applebot"], [/YandexBot/i, "YandexBot"], [/Baiduspider/i, "Baiduspider"], [/DuckDuckBot/i, "DuckDuckBot"], [/facebookexternalhit/i, "Facebook"], [/Twitterbot/i, "Twitterbot"], [/Slackbot/i, "Slackbot"], [/bytespider/i, "Bytespider"], [/AhrefsBot/i, "AhrefsBot"], [/curl\//i, "curl"], [/python-requests|python-urllib|aiohttp/i, "Python HTTP client"], [/Go-http-client/i, "Go HTTP client"], [/bot|crawler|spider|slurp/i, "Bot"]];
/** Identifies browser, engine, OS (with version), device class/model and named bots. */
export function parseUaDetails(ua: string): UaDetails {
  if (!ua.trim()) throw new Error("Paste a User-Agent string.");
  const v = (re: RegExp) => ua.match(re)?.[1] ?? null;
  const bot = BOTS.find(([re]) => re.test(ua))?.[1] ?? null;
  const browsers: [RegExp, string][] = [[/MicroMessenger\/([\d.]+)/, "WeChat"], [/ QQ\/([\d.]+)/, "QQ"], [/EdgA?\/([\d.]+)|EdgiOS\/([\d.]+)/, "Microsoft Edge"], [/OPR\/([\d.]+)|OPiOS\/([\d.]+)/, "Opera"], [/SamsungBrowser\/([\d.]+)/, "Samsung Internet"], [/UCBrowser\/([\d.]+)/, "UC Browser"], [/YaBrowser\/([\d.]+)/, "Yandex Browser"], [/Vivaldi\/([\d.]+)/, "Vivaldi"], [/FxiOS\/([\d.]+)/, "Firefox (iOS)"], [/Firefox\/([\d.]+)/, "Firefox"], [/CriOS\/([\d.]+)/, "Chrome (iOS)"], [/HeadlessChrome\/([\d.]+)/, "Headless Chrome"], [/Chrome\/([\d.]+)/, "Chrome"], [/Version\/([\d.]+).*Safari\//, "Safari"], [/Safari\//, "Safari"]];
  let browser = "Unknown", browserVersion: string | null = null;
  for (const [re, name] of browsers) { const m = ua.match(re); if (m) { browser = name; browserVersion = m.slice(1).find(Boolean) ?? null; break; } }
  if (browser === "Chrome" && /; wv\)/.test(ua)) browser = "Android WebView";
  const ios = /iPhone|iPad|iPod/.test(ua);
  const engine = ios ? "WebKit" : /Gecko\/\d/.test(ua) && /Firefox/.test(ua) ? "Gecko" : /Chrome\/|Chromium/.test(ua) ? "Blink" : /AppleWebKit/.test(ua) ? "WebKit" : /Trident/.test(ua) ? "Trident" : "Unknown";
  let os = "Unknown", osVersion: string | null = null;
  if (/Windows NT 10/.test(ua)) { os = "Windows"; osVersion = "10 or 11"; }
  else if (/Windows NT ([\d.]+)/.test(ua)) { os = "Windows"; osVersion = ({ "6.3": "8.1", "6.2": "8", "6.1": "7", "6.0": "Vista", "5.1": "XP" } as Record<string, string>)[v(/Windows NT ([\d.]+)/)!] ?? v(/Windows NT ([\d.]+)/); }
  else if (/HarmonyOS/.test(ua)) { os = "HarmonyOS"; osVersion = v(/HarmonyOS[ /]?([\d.]+)/); }
  else if (/Android/.test(ua)) { os = "Android"; osVersion = v(/Android ([\d.]+)/); }
  else if (/iPad/.test(ua)) { os = "iPadOS"; osVersion = v(/OS ([\d_]+)/)?.replace(/_/g, ".") ?? null; }
  else if (ios) { os = "iOS"; osVersion = v(/OS ([\d_]+)/)?.replace(/_/g, ".") ?? null; }
  else if (/CrOS/.test(ua)) { os = "ChromeOS"; osVersion = v(/CrOS \S+ ([\d.]+)/); }
  else if (/Mac OS X/.test(ua)) { os = "macOS"; osVersion = v(/Mac OS X ([\d_.]+)/)?.replace(/_/g, ".") ?? null; }
  else if (/Linux/.test(ua)) os = /Ubuntu/.test(ua) ? "Ubuntu Linux" : "Linux";
  const model = /Android/.test(ua) ? (v(/Android [\d.]+; (?:[a-z]{2}[-_][a-z]{2}; )?([^;)]+?)(?: Build\/|\))/i)?.trim() || null) : ios ? (ua.match(/iPhone|iPad|iPod/)?.[0] ?? null) : null;
  const device: UaDetails["device"] = bot ? "bot" : /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "tablet" : /Mobi|iPhone|iPod|Android/.test(ua) ? "mobile" : os === "Unknown" ? "unknown" : "desktop";
  return { browser: bot && browser === "Unknown" ? bot : browser, browserVersion, engine, os, osVersion, device, model: model === "K" ? null : model, bot };
}
