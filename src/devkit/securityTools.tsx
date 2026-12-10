import { useEffect, useMemo, useRef, useState } from "react";
import type { Locale } from "../i18n";
import { copy } from "../i18n";
import { devExamples } from "../toolExamples";
import { base64Encode, formatBytes, toHex, utf8 } from "./encoding.ts";
import { HASHES, decodeJwt, entropyBits, formatUuid, generatePassword, hashBytes, inspectUuid, isHmacAlg, isPublicKeyAlg, jwtStatus, normaliseDigest, passwordPools, strength, uuidV4, uuidV7, verifyJwt, TIME_CLAIMS, type HashName, type PasswordOptions, type UuidFormat } from "./security.ts";
import { relativeTime, shortDuration } from "./time.ts";
import { humanDuration } from "./numeric.ts";
import { CopyButton, ErrorNote, Field, FileDrop, JsonTree, Rows, Seg, Shell, Summary, download, useToolUse, useTr } from "./ui";

const fmtDate = (ms: number, locale: Locale) => new Date(ms).toLocaleString(locale === "zh" ? "zh-CN" : locale, { dateStyle: "medium", timeStyle: "medium" });

/** Runs an async computation keyed by its inputs; stale results are ignored. */
function useAsync<T>(key: string, compute: () => Promise<T>): { key: string; value?: T; error?: string } | null {
  const [state, setState] = useState<{ key: string; value?: T; error?: string } | null>(null);
  useEffect(() => {
    let live = true;
    compute().then(value => { if (live) setState({ key, value }); }, (error: Error) => { if (live) setState({ key, error: error.message }); });
    return () => { live = false; };
    // compute is recreated every render; key captures all of its inputs.
  }, [key]);
  return state && state.key === key ? state : null;
}

const CLAIM_NAMES: Record<string, [string, string]> = { iss: ["Issuer", "签发者"], sub: ["Subject", "主体（用户）"], aud: ["Audience", "受众"], exp: ["Expires", "过期时间"], nbf: ["Not before", "生效时间"], iat: ["Issued at", "签发时间"], jti: ["JWT ID", "令牌 ID"], azp: ["Authorized party", "授权方"], scope: ["Scopes", "权限范围"], nonce: ["Nonce", "随机数"], auth_time: ["Authenticated at", "认证时间"], alg: ["Algorithm", "签名算法"], typ: ["Type", "类型"], kid: ["Key ID", "密钥 ID"], email: ["Email", "邮箱"], name: ["Name", "姓名"], roles: ["Roles", "角色"] };

export function JwtTool({ locale }: { locale: Locale }) {
  const t = copy[locale], tr = useTr(locale), used = useToolUse();
  const [token, setToken] = useState(devExamples.jwt || "");
  const [key, setKey] = useState("");
  const [keyB64, setKeyB64] = useState(false);
  const [now] = useState(() => Date.now());
  const decoded = useMemo(() => { try { return { ok: true as const, ...decodeJwt(token) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [token]);
  const alg = decoded.ok ? decoded.header.alg : undefined;
  const verification = useAsync(`${token}\u0000${key}\u0000${keyB64}`, async () => (key.trim() && decoded.ok ? verifyJwt(token, key, keyB64) : null));
  const status = decoded.ok ? jwtStatus(decoded.payload, now / 1000) : null;
  const zh = locale === "zh";
  // Short windows read best as "2 h 5 min"; long ones as Intl relative time ("in 3 years").
  const span = (seconds: number, sign: 1 | -1) => seconds < 86400 * 3 ? shortDuration(seconds, zh) : relativeTime(now + sign * seconds * 1000, now, locale).replace(/^in /, "").replace(/ ago$/, "").replace(/后$|前$/, "");
  const statusText = !status ? "" : status.state === "expired" ? tr(`Expired ${span(status.seconds, -1)} ago`, `已过期 ${span(status.seconds, -1)}`) : status.state === "valid" ? tr(`Valid · expires in ${span(status.seconds, 1)}`, `有效 · ${span(status.seconds, 1)}后过期`) : status.state === "not-yet" ? tr(`Not valid yet (starts in ${span(status.seconds, 1)})`, `尚未生效（${span(status.seconds, 1)}后生效）`) : tr("No expiry (exp) claim", "没有过期时间（exp）");
  const annotate = (name: string, value: unknown) => {
    const label = CLAIM_NAMES[name]?.[zh ? 1 : 0];
    const time = TIME_CLAIMS.includes(name) && typeof value === "number" ? `${fmtDate(value * 1000, locale)} · ${relativeTime(value * 1000, now, locale)}` : "";
    return label || time ? <span className="dk-json-note">{[label, time].filter(Boolean).join(" · ")}</span> : null;
  };
  const sigState = alg === "none" ? { tone: "bad" as const, text: tr("alg: none — unsigned token, never trust it", "alg: none：未签名的令牌，切勿信任") }
    : !key.trim() ? { tone: "muted" as const, text: tr("Signature not verified — paste the secret or public key below", "签名未验证：可在下方粘贴密钥或公钥") }
    : !verification ? { tone: "muted" as const, text: tr("Verifying…", "验证中…") }
    : verification.error ? { tone: "bad" as const, text: verification.error }
    : verification.value ? { tone: "ok" as const, text: tr("Signature verified", "签名验证通过") } : { tone: "bad" as const, text: tr("Invalid signature", "签名无效") };
  return <Shell locale={locale} className="dk-jwt" privacy={tr("Tokens and keys never leave this browser", "令牌和密钥不会离开此浏览器")}>
    <div className="dk-grid wide-left">
      <div className="dk-stack">
        <Field label={tr("Encoded token", "编码后的令牌")}><textarea value={token} spellCheck={false} placeholder="eyJhbGciOi…" onChange={e => { setToken(e.target.value); used(); }}/></Field>
        {decoded.ok && <div className="dk-jwt-color" aria-hidden="true"><span className="dk-jwt-h">{decoded.raw[0]}</span>.<span className="dk-jwt-p">{decoded.raw[1]}</span>.<span className="dk-jwt-s">{decoded.raw[2]}</span></div>}
        <div className="dk-field">
          <span className="dk-label">{isPublicKeyAlg(alg) ? tr("Public key (PEM or JWK) to verify", "用于验证的公钥（PEM 或 JWK）") : tr("Secret to verify (HS256/384/512)", "用于验证的密钥（HS256/384/512）")}</span>
          <textarea className="dk-short" value={key} spellCheck={false} placeholder={isPublicKeyAlg(alg) ? "-----BEGIN PUBLIC KEY-----" : "your-256-bit-secret"} onChange={e => { setKey(e.target.value); used(); }} aria-label={tr("Verification key", "验证密钥")}/>
          {isHmacAlg(alg) && <label className="dk-check"><input type="checkbox" checked={keyB64} onChange={e => setKeyB64(e.target.checked)}/>{tr("Secret is Base64-encoded", "密钥是 Base64 编码")}</label>}
          <p className="dk-hint">{tr("Verification uses WebCrypto in this tab. Never paste production private keys into any website.", "验证在本页用 WebCrypto 完成。不要把生产环境私钥粘贴到任何网站。")}</p>
        </div>
      </div>
      <div className="dk-stack">
        {!decoded.ok ? <ErrorNote message={decoded.error}/> : <>
          <Summary tone={alg === "none" || status?.state === "expired" || status?.state === "not-yet" ? "bad" : status?.state === "no-exp" ? "warn" : "ok"} detail={<span className={`dk-badge ${sigState.tone === "ok" ? "ok" : sigState.tone === "bad" ? "bad" : ""}`}>{sigState.text}</span>}>{statusText}</Summary>
          <div className="dk-field"><span className="dk-label dk-part-title dk-jwt-h">{tr("Header", "头部")} · {String(alg ?? "?")}</span><div className="dk-json"><JsonTree value={decoded.header} annotate={annotate}/></div></div>
          <div className="dk-field"><span className="dk-label dk-part-title dk-jwt-p">{tr("Payload (claims)", "载荷（声明）")}</span><div className="dk-json"><JsonTree value={decoded.payload} annotate={annotate}/></div>
            <div><CopyButton text={JSON.stringify(decoded.payload, null, 2)} locale={locale} label={`${t.copy} JSON`}/></div></div>
          <p className="dk-hint"><span className="dk-part-title dk-jwt-s" style={{ display: "inline-flex" }}>{tr("Signature", "签名")}</span> {tr(`${decoded.signatureBytes} bytes`, `${decoded.signatureBytes} 字节`)}</p>
        </>}
      </div>
    </div>
  </Shell>;
}

export function HashTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse();
  const [text, setText] = useState("The quick brown fox jumps over the lazy dog");
  // drop counts every file read, so re-dropping a same-name, same-size file still re-hashes it.
  const [file, setFile] = useState<{ name: string; bytes: Uint8Array; drop: number } | null>(null);
  const drops = useRef(0);
  const [key, setKey] = useState("");
  const [format, setFormat] = useState<"hex" | "HEX" | "base64">("hex");
  const [expected, setExpected] = useState("");
  const data = file ? file.bytes : utf8(text);
  const sourceKey = file ? `file:${file.drop}:${file.name}:${file.bytes.length}` : `text:${text}`;
  const result = useAsync(`${sourceKey}\u0000${key}`, async () => {
    const rows: [HashName, Uint8Array | null][] = [];
    for (const name of HASHES) rows.push([name, key && name === "MD5" ? null : await hashBytes(name, data, key ? utf8(key) : undefined)]);
    return rows;
  });
  const show = (bytes: Uint8Array) => format === "base64" ? base64Encode(bytes) : format === "HEX" ? toHex(bytes).toUpperCase() : toHex(bytes);
  const wanted = expected.trim() ? normaliseDigest(expected) : "";
  const match = wanted && result?.value?.find(([, b]) => b && toHex(b) === wanted)?.[0];
  return <Shell locale={locale} privacy={tr("Text, files and keys are hashed in this browser", "文本、文件和密钥都在本浏览器内计算")}>
    <div className="dk-grid">
      <div className="dk-stack">
        <Field label={file ? tr("File", "文件") : tr("Text", "文本")}><textarea value={file ? "" : text} disabled={Boolean(file)} placeholder={file ? `${file.name} · ${formatBytes(file.bytes.length)}` : ""} spellCheck={false} onChange={e => { setText(e.target.value); used(); }}/></Field>
        <FileDrop label={file ? `${file.name} · ${formatBytes(file.bytes.length)}` : tr("Or drop a file to get its checksum", "或拖入文件计算校验和")} hint={file ? tr("Click to choose another file", "点击选择其他文件") : tr("Read locally; never uploaded", "仅在本地读取，不会上传")} onFile={(f, bytes) => { drops.current += 1; setFile({ name: f.name, bytes, drop: drops.current }); used(); }}/>
        {file && <div><button type="button" onClick={() => setFile(null)}>{tr("Back to text", "改回文本")}</button></div>}
        <Field label={tr("HMAC key (optional)", "HMAC 密钥（可选）")}><input className="dk-input-mono" value={key} onChange={e => setKey(e.target.value)} placeholder={tr("Leave empty for a plain hash", "留空则计算普通哈希")} autoComplete="off" spellCheck={false}/></Field>
        <Field label={tr("Compare with an expected hash", "与预期哈希比对")}><input className="dk-input-mono" value={expected} onChange={e => setExpected(e.target.value)} placeholder={tr("Paste the checksum from the download page", "粘贴下载页公布的校验值")} spellCheck={false}/></Field>
      </div>
      <div className="dk-stack">
        {wanted ? <Summary tone={match ? "ok" : "bad"}>{match ? tr(`✓ Matches ${key ? "HMAC-" : ""}${match}`, `✓ 与 ${key ? "HMAC-" : ""}${match} 一致`) : tr("✗ No algorithm matches the expected hash", "✗ 没有算法与预期哈希一致")}</Summary>
          : <Summary detail={key ? tr("HMAC with your key", "使用你的密钥计算 HMAC") : undefined}>{tr(`${formatBytes(data.length)} hashed with ${key ? 4 : 5} algorithms`, `已用 ${key ? 4 : 5} 种算法计算 ${formatBytes(data.length)}`)}</Summary>}
        <div className="dk-toolbar"><Seg label={tr("Output format", "输出格式")} value={format} onChange={setFormat} options={[["hex", "hex"], ["HEX", "HEX"], ["base64", "Base64"]]}/></div>
        {result?.error ? <ErrorNote message={result.error}/> : <Rows locale={locale} rows={(result?.value || HASHES.map(n => [n, null] as [HashName, null])).map(([name, bytes]) => ({
          label: `${key ? "HMAC-" : ""}${name}`, value: bytes ? show(bytes) : result ? "—" : "…", copy: Boolean(bytes), highlight: match === name,
          hint: bytes ? undefined : result && key && name === "MD5" ? tr("Not available for HMAC", "HMAC 不支持") : undefined,
        }))}/>}
        <p className="dk-hint">{tr("MD5 and SHA-1 are fine for spotting corrupted downloads but not for security; use SHA-256 or better.", "MD5 和 SHA-1 适合检查下载是否损坏，但不适合安全用途；请使用 SHA-256 或更强算法。")}</p>
      </div>
    </div>
  </Shell>;
}

export function UuidTool({ locale }: { locale: Locale }) {
  const t = copy[locale], tr = useTr(locale), used = useToolUse();
  const [version, setVersion] = useState<"v4" | "v7">("v4");
  const [count, setCount] = useState(5);
  const [fmt, setFmt] = useState<UuidFormat>({ upper: false, hyphens: true, braces: false });
  const make = (v: "v4" | "v7", n: number) => Array.from({ length: Math.max(1, Math.min(1000, n || 1)) }, () => v === "v7" ? uuidV7() : uuidV4());
  const [ids, setIds] = useState(() => make("v4", 5));
  const [inspect, setInspect] = useState("");
  const regenerate = (v = version, n = count) => { setIds(make(v, n)); used(); };
  const list = ids.map(id => formatUuid(id, fmt)).join("\n");
  const info = useMemo(() => { if (!inspect.trim()) return null; try { return { ok: true as const, ...inspectUuid(inspect) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [inspect]);
  const check = (k: keyof UuidFormat, label: string) => <label className="dk-check"><input type="checkbox" checked={fmt[k]} onChange={e => setFmt({ ...fmt, [k]: e.target.checked })}/>{label}</label>;
  return <Shell locale={locale}>
    <div className="dk-toolbar">
      <Seg label={tr("Version", "版本")} value={version} onChange={v => { setVersion(v); regenerate(v); }} options={[["v4", tr("v4 · random", "v4 · 随机")], ["v7", tr("v7 · time-ordered", "v7 · 按时间排序")]]}/>
      <label className="dk-check">{tr("Count", "数量")} <input type="number" min={1} max={1000} value={count} style={{ width: 90 }} onChange={e => { const n = Number(e.target.value); setCount(n); if (n >= 1) regenerate(version, n); }}/></label>
      <button type="button" className="primary" onClick={() => regenerate()}>↻ {tr("Generate", "重新生成")}</button>
    </div>
    <div className="dk-toolbar">{check("upper", tr("Uppercase", "大写"))}{check("hyphens", tr("Hyphens", "连字符"))}{check("braces", tr("{Braces}", "{花括号}"))}</div>
    <Summary detail={version === "v7" ? tr("v7 starts with a millisecond timestamp, so new IDs sort after old ones — good for database keys.", "v7 以毫秒时间戳开头，新 ID 排在旧 ID 之后，适合作数据库主键。") : tr("v4 has 122 random bits from crypto.getRandomValues.", "v4 含 122 位来自 crypto.getRandomValues 的随机数。")}>{tr(`${ids.length} UUID ${version}`, `${ids.length} 个 UUID ${version}`)}</Summary>
    <textarea readOnly value={list} aria-label={t.output} style={{ minHeight: Math.min(320, 40 + ids.length * 20) }}/>
    <div className="dk-toolbar" style={{ marginTop: 8 }}><CopyButton text={list} locale={locale} label={ids.length > 1 ? tr("Copy all", "全部复制") : t.copy}/><button type="button" onClick={() => download(`uuids-${version}.txt`, list + "\n", "text/plain")}>{t.download} .txt</button></div>
    <p className="dk-section-title">{tr("Inspect a UUID", "解析 UUID")}</p>
    <input className="dk-input-mono" value={inspect} onChange={e => setInspect(e.target.value)} placeholder="018f3a8e-7c4b-7d2e-9a1f-3c5d7e9f1a2b" aria-label={tr("UUID to inspect", "要解析的 UUID")} spellCheck={false}/>
    {info && (info.ok ? <div style={{ marginTop: 10 }}><Rows locale={locale} rows={[
      { label: tr("Canonical", "标准格式"), value: info.canonical },
      { label: tr("Version", "版本"), value: info.nil ? "Nil" : info.max ? "Max" : `v${info.version}`, copy: false },
      { label: tr("Variant", "变体"), value: info.variant, copy: false, mono: false },
      ...(info.timestamp !== undefined ? [{ label: tr("Created", "生成时间"), value: new Date(info.timestamp).toISOString(), hint: fmtDate(info.timestamp, locale) }] : []),
    ]}/></div> : <div style={{ marginTop: 10 }}><ErrorNote message={info.error}/></div>)}
  </Shell>;
}

const LABELS: Record<string, [string, string]> = { weak: ["Weak", "弱"], fair: ["Fair", "一般"], strong: ["Strong", "强"], excellent: ["Excellent", "极强"] };
export function PasswordTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse();
  const [opts, setOpts] = useState<PasswordOptions>({ length: 20, upper: true, lower: true, digits: true, symbols: true, avoidAmbiguous: true });
  const make = (o: PasswordOptions) => { try { return Array.from({ length: 5 }, () => generatePassword(o)); } catch { return []; } };
  const [list, setList] = useState(() => make(opts));
  const update = (next: PasswordOptions) => { setOpts(next); setList(make(next)); used(); };
  const pool = passwordPools(opts).join("").length;
  const bits = entropyBits(opts.length, pool), level = strength(bits);
  // Offline attacker guessing 10 billion passwords per second; on average half the space is searched.
  const crackSeconds = 2 ** Math.min(bits, 1000) / 2 / 1e10;
  const crack = crackSeconds > 3.15e10 ? tr("centuries", "数百年以上") : humanDuration(crackSeconds, locale === "zh");
  const toggle = (k: keyof PasswordOptions, label: string) => <label className="dk-check"><input type="checkbox" checked={Boolean(opts[k])} onChange={e => update({ ...opts, [k]: e.target.checked })}/>{label}</label>;
  return <Shell locale={locale} privacy={tr("Generated with crypto.getRandomValues; never stored or sent", "使用 crypto.getRandomValues 生成，不保存、不发送")}>
    <div className="dk-grid">
      <div className="dk-stack">
        <div className="dk-field"><span className="dk-label">{tr("Length", "长度")}: {opts.length}</span>
          <input type="range" min={8} max={128} value={opts.length} onChange={e => update({ ...opts, length: Number(e.target.value) })} aria-label={tr("Length", "长度")}/></div>
        <div className="dk-toolbar">{toggle("upper", "A–Z")}{toggle("lower", "a–z")}{toggle("digits", "0–9")}{toggle("symbols", "!@#$%")}</div>
        <div className="dk-toolbar">{toggle("avoidAmbiguous", tr("Avoid look-alikes (I l 1 O 0)", "排除易混字符（I l 1 O 0）"))}</div>
        <div className="dk-field"><span className="dk-label">{tr("Strength", "强度")}: {LABELS[level][locale === "zh" ? 1 : 0]} · {Math.round(bits)} bits</span>
          <div className={`dk-meter ${level}`}><i style={{ width: `${Math.min(100, bits / 128 * 100)}%` }}/></div>
          <p className="dk-hint">{tr(`Time to guess at 10 billion tries per second: ${crack}.`, `以每秒 100 亿次猜测计算，破解约需：${crack}。`)}</p></div>
      </div>
      <div className="dk-stack">
        {list.length ? <>
          <Summary tone={level === "weak" ? "bad" : level === "fair" ? "warn" : "ok"}><span className="dk-secret">{list[0]}</span></Summary>
          <div className="dk-toolbar"><CopyButton text={list[0]} locale={locale}/><button type="button" className="primary" onClick={() => update(opts)}>↻ {tr("Regenerate", "重新生成")}</button></div>
          <Rows locale={locale} rows={list.slice(1).map((p, i) => ({ label: tr(`Alternative ${i + 1}`, `备选 ${i + 1}`), value: p }))}/>
        </> : <><Summary tone="bad">{tr("Choose at least one character set", "请至少选择一种字符")}</Summary></>}
      </div>
    </div>
  </Shell>;
}
