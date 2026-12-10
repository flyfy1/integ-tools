import { useMemo, useState, type ReactNode } from "react";
import type { Locale } from "../i18n";
import { copy } from "../i18n";
import { devExamples } from "../toolExamples";
import { base32DecodeBytes, base32EncodeBytes, base64Decode, base64Encode, buildDataUri, buildUrl, bytesFrom, bytesTo, charBytes, formatBytes, looksLikeBase32, looksLikeBase64, looksPrintable, looksUrlEncoded, parseDataUri, parseUrlParts, stillEncoded, toHex, urlDecode, urlEncode, utf8, utf8OrNull, type ByteFormat, type QueryParam, type UrlMode } from "./encoding.ts";
import { MIME_LIST } from "./web.ts";
import { CopyButton, ErrorNote, FileDrop, Field, Rows, Seg, Shell, Summary, download, useToolUse, useTr } from "./ui";

type Mode = "encode" | "decode";
type Result = { ok: true; text: string; summary: string; binary?: Uint8Array; tone?: "ok" | "warn" } | { ok: false; error: string };
const run = (fn: () => Result): Result => { try { return fn(); } catch (error) { return { ok: false, error: (error as Error).message }; } };

/** Shared layout for two-way text converters: mode, live input → output, swap, copy. */
function Converter({ locale, mode, setMode, input, setInput, result, extra, detect, inputLabel, outputLabel, children, binaryName }: {
  locale: Locale; mode: Mode; setMode: (m: Mode) => void; input: string; setInput: (v: string) => void; result: Result;
  extra?: ReactNode; detect?: ReactNode; inputLabel?: string; outputLabel?: string; children?: ReactNode; binaryName?: string;
}) {
  const t = copy[locale], tr = useTr(locale), used = useToolUse();
  const swap = () => { if (result.ok && !result.binary) { setInput(result.text); setMode(mode === "encode" ? "decode" : "encode"); used(); } };
  return <>
    <div className="dk-toolbar">
      <Seg label={tr("Direction", "方向")} value={mode} onChange={m => { setMode(m); used(); }} options={[["encode", tr("Encode", "编码")], ["decode", tr("Decode", "解码")]]}/>
      <button type="button" onClick={swap} disabled={!result.ok || Boolean(result.binary)} title={tr("Use the output as the new input and flip direction", "把输出作为新输入并切换方向")}>⇅ {tr("Swap", "互换")}</button>
      {extra}
    </div>
    {detect}
    {result.ok ? <Summary tone={result.tone || "ok"}>{result.summary}</Summary> : <ErrorNote message={result.error}/>}
    <div className="dk-grid">
      <Field label={inputLabel || t.input}><textarea value={input} spellCheck={false} onChange={e => { setInput(e.target.value); used(); }}/></Field>
      <div className="dk-field">
        <span className="dk-label">{outputLabel || t.output}</span>
        <textarea readOnly value={result.ok ? result.text : ""} aria-label={outputLabel || t.output}/>
        <div className="dk-toolbar">
          <CopyButton text={result.ok ? result.text : ""} locale={locale}/>
          {result.ok && result.binary && <button type="button" onClick={() => download(binaryName || "decoded.bin", result.binary!.slice().buffer)}>{t.download} .bin</button>}
        </div>
      </div>
    </div>
    {children}
  </>;
}

const DetectHint = ({ text, action, onClick }: { text: string; action: string; onClick: () => void }) =>
  <p className="dk-hint" role="status">{text} <button type="button" onClick={onClick}>{action}</button></p>;

export function Base64Tool({ locale }: { locale: Locale }) {
  const tr = useTr(locale);
  const [input, setInput] = useState(devExamples.base64 || "Hello, 世界!");
  const [mode, setMode] = useState<Mode>("encode");
  const [urlSafe, setUrlSafe] = useState(false);
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const result = useMemo<Result>(() => run(() => {
    if (mode === "encode") {
      const bytes = file && input === "" ? file.bytes : utf8(input);
      const text = base64Encode(bytes, urlSafe);
      return { ok: true, text, summary: tr(`${formatBytes(bytes.length)} → ${text.length.toLocaleString()} Base64 characters`, `${formatBytes(bytes.length)} → ${text.length.toLocaleString()} 个 Base64 字符`) };
    }
    const bytes = base64Decode(input), text = utf8OrNull(bytes);
    if (text !== null && looksPrintable(text)) return { ok: true, text, summary: tr(`Decoded ${formatBytes(bytes.length)} of UTF-8 text`, `已解码 ${formatBytes(bytes.length)} UTF-8 文本`) };
    return { ok: true, text: toHex(bytes, " "), binary: bytes, tone: "warn", summary: tr(`Decoded ${formatBytes(bytes.length)} of binary data — shown as hex; download to save the file`, `已解码 ${formatBytes(bytes.length)} 二进制数据（以十六进制显示），可下载为文件`) };
  }), [input, mode, urlSafe, file, tr]);
  const detect = mode === "encode" && !file && looksLikeBase64(input) ? <DetectHint text={tr("This looks like Base64 already.", "这看起来已经是 Base64。")} action={tr("Decode it", "解码")} onClick={() => setMode("decode")}/> : null;
  return <Shell locale={locale}>
    <Converter locale={locale} mode={mode} setMode={setMode} input={input} setInput={v => { setInput(v); if (v) setFile(null); }} result={result} detect={detect}
      extra={<label className="dk-check"><input type="checkbox" checked={urlSafe} onChange={e => setUrlSafe(e.target.checked)}/>{tr("URL-safe (-_ , no padding)", "URL 安全（-_，无填充）")}</label>}>
      {mode === "encode" && <div className="dk-stack" style={{ marginTop: 14 }}>
        <FileDrop label={file ? `${file.name} · ${formatBytes(file.bytes.length)}` : tr("Encode a file instead: drop it here or click", "改为编码文件：拖到这里或点击选择")} hint={tr("The file is read in this tab and never uploaded.", "文件只在本页读取，不会上传。")} onFile={(f, bytes) => { setFile({ name: f.name, bytes }); setInput(""); }}/>
      </div>}
      <p className="dk-hint">{tr("Decoding accepts standard and URL-safe Base64, line breaks and missing “=” padding.", "解码支持标准与 URL 安全 Base64，可包含换行，缺少“=”填充也能识别。")}</p>
    </Converter>
  </Shell>;
}

export function Base32Tool({ locale }: { locale: Locale }) {
  const tr = useTr(locale);
  const [input, setInput] = useState("Hello, 世界");
  const [mode, setMode] = useState<Mode>("encode");
  const [pad, setPad] = useState(true);
  const result = useMemo<Result>(() => run(() => {
    if (mode === "encode") { const bytes = utf8(input), text = base32EncodeBytes(bytes, pad); return { ok: true, text, summary: tr(`${formatBytes(bytes.length)} → ${text.length} Base32 characters`, `${formatBytes(bytes.length)} → ${text.length} 个 Base32 字符`) }; }
    const bytes = base32DecodeBytes(input), text = utf8OrNull(bytes);
    if (text !== null && looksPrintable(text)) return { ok: true, text, summary: tr(`Decoded ${formatBytes(bytes.length)} of UTF-8 text`, `已解码 ${formatBytes(bytes.length)} UTF-8 文本`) };
    return { ok: true, text: toHex(bytes), tone: "warn", summary: tr(`${bytes.length} bytes of binary data (e.g. a TOTP secret) — shown as hex`, `${bytes.length} 字节二进制数据（例如 TOTP 密钥），以十六进制显示`) };
  }), [input, mode, pad, tr]);
  const detect = mode === "encode" && looksLikeBase32(input) ? <DetectHint text={tr("This looks like Base32 (e.g. an authenticator setup key).", "这看起来是 Base32（例如身份验证器的设置密钥）。")} action={tr("Decode it", "解码")} onClick={() => setMode("decode")}/> : null;
  return <Shell locale={locale}>
    <Converter locale={locale} mode={mode} setMode={setMode} input={input} setInput={setInput} result={result} detect={detect}
      extra={mode === "encode" && <label className="dk-check"><input type="checkbox" checked={pad} onChange={e => setPad(e.target.checked)}/>{tr("“=” padding", "“=” 填充")}</label>}>
      <p className="dk-hint">{tr("Decoding ignores spaces, dashes, lowercase and missing padding, so authenticator keys like “jbsw y3dp ehpk 3pxp” work as pasted. TOTP URIs usually omit padding.", "解码会忽略空格、短横线、小写和缺失的填充，像“jbsw y3dp ehpk 3pxp”这样的验证器密钥可直接粘贴。TOTP 链接通常不带填充。")}</p>
    </Converter>
  </Shell>;
}

export function BinaryTextTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale);
  const [input, setInput] = useState("Hello, 世界");
  const [mode, setMode] = useState<Mode>("encode");
  const [format, setFormat] = useState<ByteFormat>("binary");
  const result = useMemo<Result>(() => run(() => {
    if (mode === "encode") { const bytes = utf8(input); return { ok: true, text: bytesTo(bytes, format), summary: tr(`${[...input].length} characters → ${bytes.length} UTF-8 bytes`, `${[...input].length} 个字符 → ${bytes.length} 个 UTF-8 字节`) }; }
    const bytes = bytesFrom(input, format), text = utf8OrNull(bytes);
    if (text === null) throw new Error(tr("These bytes are not valid UTF-8 text.", "这些字节不是有效的 UTF-8 文本。"));
    return { ok: true, text, summary: tr(`${bytes.length} bytes → ${[...text].length} characters`, `${bytes.length} 个字节 → ${[...text].length} 个字符`) };
  }), [input, mode, format, tr]);
  const breakdown = mode === "encode" ? charBytes(input) : result.ok ? charBytes(result.text) : [];
  return <Shell locale={locale}>
    <Converter locale={locale} mode={mode} setMode={setMode} input={input} setInput={setInput} result={result}
      inputLabel={mode === "encode" ? tr("Text", "文本") : tr(`Bytes (${format})`, `字节（${format}）`)} outputLabel={mode === "encode" ? tr(`Bytes (${format})`, `字节（${format}）`) : tr("Text", "文本")}
      extra={<Seg label={tr("Byte format", "字节格式")} value={format} onChange={setFormat} options={[["binary", tr("Binary", "二进制")], ["hex", "Hex"], ["decimal", tr("Decimal", "十进制")], ["octal", tr("Octal", "八进制")]]}/>}>
      {breakdown.length > 0 && <>
        <p className="dk-section-title">{tr("Character by character (UTF-8)", "逐字符拆解（UTF-8）")}</p>
        <div className="dk-table-wrap"><table className="dk-table"><thead><tr><th>{tr("Char", "字符")}</th><th>{tr("Code point", "码点")}</th><th>{tr("Bytes", "字节")}</th></tr></thead>
          <tbody>{breakdown.map((row, i) => <tr key={i}><td className="dk-mono">{row.char === " " ? "␠" : row.char}</td><td className="dk-mono">{row.code}</td><td className="dk-mono">{bytesTo(row.bytes, format)}</td></tr>)}</tbody></table></div>
      </>}
    </Converter>
  </Shell>;
}

const guessMime = (name: string) => MIME_LIST.find(([ext]) => name.toLowerCase().endsWith(`.${ext}`))?.[1] || "application/octet-stream";
export function DataUriTool({ locale }: { locale: Locale }) {
  const t = copy[locale], tr = useTr(locale), used = useToolUse();
  const [mode, setMode] = useState<"text" | "file" | "inspect">("text");
  const [text, setText] = useState(devExamples.datauri || "Hello, world!");
  const [mime, setMime] = useState("text/plain");
  const [enc, setEnc] = useState<"auto" | "base64" | "percent">("auto");
  const [file, setFile] = useState<{ name: string; mime: string; bytes: Uint8Array } | null>(null);
  const [uri, setUri] = useState("");
  const built = useMemo(() => {
    if (mode === "text") return { uri: buildDataUri(utf8(text), mime, enc), size: utf8(text).length, mime };
    if (mode === "file" && file) return { uri: buildDataUri(file.bytes, file.mime, file.mime === "image/svg+xml" ? enc : "base64"), size: file.bytes.length, mime: file.mime };
    return null;
  }, [mode, text, mime, enc, file]);
  const inspected = useMemo(() => { if (mode !== "inspect" || !uri.trim()) return null; try { return { ok: true as const, data: parseDataUri(uri) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [mode, uri]);
  const snippets = built ? [
    { label: tr("Data URI", "Data URI"), value: built.uri },
    ...(/^(image|font)\//.test(built.mime) ? [{ label: "CSS", value: built.mime.startsWith("font/") ? `src: url("${built.uri}") format("${built.mime.slice(5)}");` : `background-image: url("${built.uri.replace(/"/g, "%22")}");` }] : []),
    { label: "HTML", value: built.mime.startsWith("image/") ? `<img src="${built.uri.replace(/"/g, "&quot;")}" alt="">` : `<a href="${built.uri.replace(/"/g, "&quot;")}" download>${tr("Download", "下载")}</a>` },
  ] : [];
  const big = built && built.uri.length > 100_000;
  return <Shell locale={locale}>
    <div className="dk-toolbar">
      <Seg label={tr("Source", "来源")} value={mode} onChange={m => { setMode(m); used(); }} options={[["text", tr("From text", "从文本")], ["file", tr("From file", "从文件")], ["inspect", tr("Inspect a data URI", "解析 data URI")]]}/>
    </div>
    {mode === "text" && <div className="dk-grid">
      <Field label={t.input}><textarea value={text} spellCheck={false} onChange={e => { setText(e.target.value); used(); }}/></Field>
      <div className="dk-stack">
        <Field label={tr("MIME type", "MIME 类型")}><select value={mime} onChange={e => setMime(e.target.value)}>{["text/plain", "text/html", "text/css", "text/csv", "application/json", "text/javascript", "image/svg+xml"].map(m => <option key={m}>{m}</option>)}</select></Field>
        <div className="dk-field"><span className="dk-label">{tr("Encoding", "编码方式")}</span><Seg label={tr("Encoding", "编码方式")} value={enc} onChange={setEnc} options={[["auto", tr("Shortest", "最短")], ["percent", tr("Percent", "百分号")], ["base64", "Base64"]]}/></div>
        <p className="dk-hint">{tr("SVG and text are usually shorter percent-encoded than in Base64; “Shortest” picks for you.", "SVG 和文本用百分号编码通常比 Base64 更短，“最短”会自动选择。")}</p>
      </div>
    </div>}
    {mode === "file" && <FileDrop label={file ? `${file.name} · ${file.mime} · ${formatBytes(file.bytes.length)}` : tr("Drop an image, font or any file here, or click to choose", "把图片、字体或任意文件拖到这里，或点击选择")} hint={tr("Read locally in this tab; nothing is uploaded.", "仅在本页本地读取，不会上传。")} onFile={(f, bytes) => { setFile({ name: f.name, mime: f.type || guessMime(f.name), bytes }); used(); }}/>}
    {mode === "inspect" && <Field label={tr("Data URI", "Data URI")}><textarea value={uri} spellCheck={false} placeholder="data:image/png;base64,iVBORw0KGgo…" onChange={e => { setUri(e.target.value); used(); }}/></Field>}
    {built && <div style={{ marginTop: 14 }}>
      <Summary tone={big ? "warn" : "ok"} detail={big ? tr("Over 100 KB: a separate file is usually faster (it can be cached).", "超过 100 KB：通常单独放一个文件更快（可被缓存）。") : undefined}>
        {tr(`${formatBytes(built.size)} → ${formatBytes(built.uri.length)} URI (${built.size ? Math.round(built.uri.length / built.size * 100) : 100}% of original)`, `${formatBytes(built.size)} → ${formatBytes(built.uri.length)} 的 URI（原始大小的 ${built.size ? Math.round(built.uri.length / built.size * 100) : 100}%）`)}
      </Summary>
      {built.mime.startsWith("image/") && <img className="dk-preview-img" src={built.uri} alt={tr("Preview", "预览")}/>}
      <Rows locale={locale} rows={snippets.map(s => ({ label: s.label, value: s.value, display: s.value.length > 400 ? `${s.value.slice(0, 160)}…` : undefined, hint: s.value.length > 400 ? tr(`${s.value.length.toLocaleString()} characters — use Copy`, `${s.value.length.toLocaleString()} 个字符，请用“复制”`) : undefined }))}/>    </div>}
    {mode === "file" && !file && <Summary tone="muted">{tr("Choose a file to create its data URI", "选择文件以生成 data URI")}</Summary>}
    {mode === "inspect" && (!inspected ? <Summary tone="muted">{tr("Paste a data: URI to see its type, size and content", "粘贴 data: URI 查看类型、大小和内容")}</Summary> : !inspected.ok ? <ErrorNote message={inspected.error}/> : <div style={{ marginTop: 14 }}>
      <Summary>{`${inspected.data.mime} · ${formatBytes(inspected.data.bytes.length)} · ${inspected.data.base64 ? "Base64" : tr("percent-encoded", "百分号编码")}`}</Summary>
      {inspected.data.mime.startsWith("image/") && <img className="dk-preview-img" src={uri.trim()} alt={tr("Preview", "预览")}/>}
      {(() => { const s = utf8OrNull(inspected.data.bytes); return s !== null && looksPrintable(s) && !inspected.data.mime.startsWith("image/") ? <pre className="dk-code">{s.slice(0, 20000)}</pre> : null; })()}
      <div className="dk-toolbar" style={{ marginTop: 10 }}><button type="button" onClick={() => download(`decoded.${MIME_LIST.find(([, m]) => m === inspected.data.mime)?.[0] || "bin"}`, inspected.data.bytes.slice().buffer, inspected.data.mime)}>{t.download}</button></div>
    </div>)}
  </Shell>;
}

export function UrlEncoderTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale);
  const [input, setInput] = useState(devExamples.url || "https://tools.integ.life/search?q=hello world&safe=true");
  const [mode, setMode] = useState<Mode>("encode");
  const [style, setStyle] = useState<UrlMode>("component");
  const [plus, setPlus] = useState(true);
  const result = useMemo<Result>(() => run(() => {
    if (mode === "encode") { const text = urlEncode(input, style); return { ok: true, text, summary: tr(`${(text.match(/%[0-9A-F]{2}/gi) || []).length} characters percent-encoded`, `编码了 ${(text.match(/%[0-9A-F]{2}/gi) || []).length} 处字符`) }; }
    const text = urlDecode(input, plus);
    return stillEncoded(text) ? { ok: true, text, tone: "warn", summary: tr("Decoded — but the result still contains %XX escapes (double-encoded?)", "已解码，但结果仍含 %XX（可能被编码了两次）") } : { ok: true, text, summary: tr("Decoded", "已解码") };
  }), [input, mode, style, plus, tr]);
  const detect = mode === "encode" && looksUrlEncoded(input) ? <DetectHint text={tr("This already contains percent-escapes.", "输入中已经包含百分号转义。")} action={tr("Decode it", "解码")} onClick={() => setMode("decode")}/>
    : mode === "decode" && result.ok && stillEncoded(result.text) ? <DetectHint text={tr("Looks double-encoded.", "看起来被编码了两次。")} action={tr("Decode again", "再解码一次")} onClick={() => setInput(result.text)}/> : null;
  // Parse: whichever side is the readable URL (the input when encoding, the output when decoding).
  const readable = mode === "encode" ? input : result.ok ? result.text : "";
  const params = /^[a-z][a-z0-9+.-]*:\/\/[^?\s]*\?\S/i.test(readable.trim()) || /^\?[^\s]/.test(readable.trim()) ? parseUrlParts(readable).params : [];
  const styles: [UrlMode, string][] =[["component", tr("Value / component", "参数值")], ["uri", tr("Full URL", "完整 URL")], ["form", tr("Form (+ for space)", "表单（空格为 +）")]];
  return <Shell locale={locale}>
    <Converter locale={locale} mode={mode} setMode={setMode} input={input} setInput={setInput} result={result} detect={detect}
      extra={mode === "encode" ? <Seg label={tr("What are you encoding?", "编码对象")} value={style} onChange={setStyle} options={styles}/> : <label className="dk-check"><input type="checkbox" checked={plus} onChange={e => setPlus(e.target.checked)}/>{tr("Treat + as space", "把 + 当作空格")}</label>}>
      <p className="dk-hint">{mode === "encode" ? {
        component: tr("encodeURIComponent: escapes everything except A–Z a–z 0–9 - _ . ! ~ * ' ( ). Use it for one query value or path segment.", "encodeURIComponent：除 A–Z a–z 0–9 - _ . ! ~ * ' ( ) 外全部转义，适合单个参数值或路径片段。"),
        uri: tr("encodeURI: keeps : / ? & = # so a whole URL stays usable; only spaces and non-ASCII are escaped.", "encodeURI：保留 : / ? & = #，整条 URL 仍可用，只转义空格和非 ASCII 字符。"),
        form: tr("application/x-www-form-urlencoded, as HTML forms send it: spaces become +.", "application/x-www-form-urlencoded，与 HTML 表单提交一致：空格变成 +。"),
      }[style] : tr("Form data and many query strings use + for spaces; turn this off when + is a literal plus sign.", "表单数据和许多查询字符串用 + 表示空格；如果 + 是真正的加号，请关闭此选项。")}</p>
      {params.length > 0 && <>
        <p className="dk-section-title">{tr("Query parameters (decoded)", "查询参数（已解码）")}</p>
        <Rows locale={locale} rows={params.map(p => ({ label: <span className="dk-mono">{p.key}</span>, value: p.value }))}/>
        <p className="dk-hint"><a href={`/${locale}/query-string-parser/`}>{tr("Edit parameters and rebuild the URL in the Query String Parser →", "在查询字符串解析器中编辑参数并重建 URL →")}</a></p>
      </>}
    </Converter>
  </Shell>;
}

export function QueryStringTool({ locale }: { locale: Locale }) {
  const t = copy[locale], tr = useTr(locale), used = useToolUse();
  const [input, setInput] = useState("https://example.com/?utm_source=newsletter&tag=tools&tag=privacy");
  const parsed = useMemo(() => parseUrlParts(input), [input]);
  const counts = parsed.params.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.key]: (acc[p.key] || 0) + 1 }), {});
  const update = (params: QueryParam[]) => { setInput(buildUrl(parsed.base, params, parsed.hash)); used(); };
  const json = JSON.stringify(parsed.params.reduce<Record<string, string | string[]>>((acc, { key, value }) => { const cur = acc[key]; acc[key] = cur === undefined ? value : Array.isArray(cur) ? [...cur, value] : [cur, value]; return acc; }, {}), null, 2);
  const parts = [[tr("Protocol", "协议"), parsed.protocol], [tr("Host", "主机"), parsed.host], [tr("Port", "端口"), parsed.port], [tr("Path", "路径"), parsed.protocol ? parsed.path : ""], [tr("Fragment (#)", "片段（#）"), parsed.hash]].filter(([, v]) => v);
  const repeated = Object.values(counts).some(n => n > 1);
  return <Shell locale={locale}>
    <Field label={tr("URL or query string", "URL 或查询字符串")}><textarea className="dk-short" value={input} spellCheck={false} onChange={e => { setInput(e.target.value); used(); }}/></Field>
    <div style={{ marginTop: 14 }}>
      <Summary detail={repeated ? tr("Repeated keys are kept in order (most servers read them as a list).", "重复的键按顺序保留（多数服务端会当作数组）。") : undefined}>{tr(`${parsed.params.length} parameters`, `${parsed.params.length} 个参数`)}{repeated ? tr(" · repeated keys", " · 含重复键") : ""}</Summary>
    </div>
    {parts.length > 0 && <Rows locale={locale} rows={parts.map(([label, value]) => ({ label, value }))}/>}
    <p className="dk-section-title">{tr("Parameters (decoded, editable)", "参数（已解码，可编辑）")}</p>
    {parsed.params.map((p, i) => <div className="dk-kv-edit" key={i}>
      <input aria-label={tr("Key", "键")} className="dk-input-mono" value={p.key} onChange={e => update(parsed.params.map((x, j) => j === i ? { ...x, key: e.target.value } : x))}/>
      <input aria-label={tr("Value", "值")} className="dk-input-mono" value={p.value} onChange={e => update(parsed.params.map((x, j) => j === i ? { ...x, value: e.target.value } : x))}/>
      <span style={{ display: "flex", gap: 4, alignItems: "center" }}>
        {counts[p.key] > 1 && <span className="dk-badge warn" title={tr("Repeated key", "重复键")}>×{counts[p.key]}</span>}
        {/^utm_/.test(p.key) && <span className="dk-badge">UTM</span>}
        <button type="button" aria-label={tr("Remove", "删除")} onClick={() => update(parsed.params.filter((_, j) => j !== i))}>✕</button>
      </span>
    </div>)}
    <div className="dk-toolbar"><button type="button" onClick={() => update([...parsed.params, { key: "param", value: "" }])}>+ {tr("Add parameter", "添加参数")}</button></div>
    <div className="dk-grid" style={{ marginTop: 6 }}>
      <div className="dk-field"><span className="dk-label">{tr("Rebuilt URL", "重建后的 URL")}</span><pre className="dk-code">{buildUrl(parsed.base, parsed.params, parsed.hash)}</pre><div><CopyButton text={buildUrl(parsed.base, parsed.params, parsed.hash)} locale={locale}/></div></div>
      <div className="dk-field"><span className="dk-label">JSON</span><pre className="dk-code">{json}</pre><div><CopyButton text={json} locale={locale}/></div></div>
    </div>
    <p className="dk-hint">{t.privacyBody}</p>
  </Shell>;
}
