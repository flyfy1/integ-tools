import { useMemo, useState } from "react";
import type { Locale } from "../i18n";
import { devExamples } from "../toolExamples";
import { SIZE_UNITS, SPEED_UNITS, WCAG, contrastRatio, groupDigits, humanDuration, ipBinary, modeToClauses, modeToOctal, modeToSymbolic, parseColor, parseInteger, parseMode, rgbToHex, rgbToHsl, splitSubnet, subnet, suggestColor, transferSeconds, twosComplement, type Rgb } from "./numeric.ts";
import { CopyButton, ErrorNote, Field, Rows, Shell, Summary, useToolUse, useTr } from "./ui";

const oneLine = (v: string) => v.replace(/\n/g, "");

export function NumberBaseTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse();
  const [input, setInput] = useState("255");
  const [base, setBase] = useState(10);
  const [custom, setCustom] = useState(36);
  const parsed = useMemo(() => { try { return { ok: true as const, ...parseInteger(input, base) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [input, base]);
  const bases: [number, string, string][] = [[2, "Binary", "二进制"], [8, "Octal", "八进制"], [10, "Decimal", "十进制"], [16, "Hex", "十六进制"]];
  return <Shell locale={locale}>
    <div className="dk-grid">
      <Field label={tr("Number", "数字")}><textarea className="dk-short dk-oneline" rows={1} value={input} spellCheck={false} onChange={e => { setInput(oneLine(e.target.value)); used(); }}/></Field>
      <Field label={tr("Input base", "输入进制")}><select value={base} onChange={e => setBase(Number(e.target.value))}>{Array.from({ length: 35 }, (_, i) => i + 2).map(b => <option key={b} value={b}>{bases.find(x => x[0] === b)?.[locale === "zh" ? 2 : 1] ?? tr(`Base ${b}`, `${b} 进制`)} ({b})</option>)}</select></Field>
    </div>
    <p className="dk-hint">{tr("Prefixes 0x, 0b and 0o override the base; spaces, commas and _ are ignored. Any size works (BigInt).", "前缀 0x、0b、0o 会覆盖所选进制；空格、逗号和下划线会被忽略。支持任意大小（BigInt）。")}</p>
    <div style={{ marginTop: 12 }}>
      {!parsed.ok ? <ErrorNote message={parsed.error}/> : (() => {
        const v = parsed.value, abs = v < 0n ? -v : v, bits = abs === 0n ? 1 : abs.toString(2).length, twos = twosComplement(v);
        const out = (b: number) => v.toString(b).toUpperCase();
        return <>
          <Summary detail={tr(`${bits} bits · read as base ${parsed.base}`, `${bits} 位 · 按 ${parsed.base} 进制读取`)}>{groupDigits(out(10), 3, ",")}</Summary>
          <Rows locale={locale} rows={[
            ...bases.map(([b, en, zh]) => ({ label: `${tr(en, zh)} (${b})`, value: (v < 0n ? "-" : "") + (b === 16 ? "0x" : b === 2 ? "0b" : b === 8 ? "0o" : "") + out(b).replace("-", ""), display: (v < 0n ? "-" : "") + (b === 2 ? groupDigits(out(2).replace("-", ""), 4) : b === 16 ? groupDigits(out(16).replace("-", ""), 4) : b === 10 ? groupDigits(out(10).replace("-", ""), 3, ",") : out(b).replace("-", "")), highlight: b === parsed.base })),
            ...(twos ? [{ label: tr(`Two's complement (${twos.bits}-bit)`, `补码（${twos.bits} 位）`), value: `0x${twos.hex}`, hint: groupDigits(twos.binary, 4) }] : []),
          ]}/>
          <div className="dk-toolbar" style={{ marginTop: 10 }}>
            <label className="dk-check">{tr("Also show base", "另显示")} <select value={custom} onChange={e => setCustom(Number(e.target.value))} style={{ width: 90 }}>{Array.from({ length: 35 }, (_, i) => i + 2).map(b => <option key={b} value={b}>{b}</option>)}</select></label>
            <b className="dk-mono">{out(custom)}</b><CopyButton text={out(custom)} locale={locale}/>
          </div>
        </>;
      })()}
    </div>
  </Shell>;
}

const IP_TYPES: Record<string, [string, string]> = { private: ["Private (RFC 1918)", "私有地址（RFC 1918）"], cgnat: ["Carrier-grade NAT (100.64/10)", "运营商级 NAT（100.64/10）"], loopback: ["Loopback", "环回地址"], "link-local": ["Link-local (169.254/16)", "链路本地（169.254/16）"], multicast: ["Multicast", "组播"], reserved: ["Reserved", "保留地址"], documentation: ["Documentation (TEST-NET)", "文档示例（TEST-NET）"], public: ["Public", "公网地址"] };
export function SubnetTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse(), zh = locale === "zh";
  const [input, setInput] = useState("192.168.1.10/24");
  const [split, setSplit] = useState(0);
  const info = useMemo(() => { try { return { ok: true as const, ...subnet(input) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [input]);
  const setPrefix = (p: number) => { if (info.ok) { setInput(`${info.address}/${p}`); used(); } };
  const bits = (n: number, prefix: number) => { const s = ipBinary(n); let seen = 0; return [...s].map((c, i) => { if (c === ".") return <span key={i}>.</span>; const net = seen++ < prefix; return <span key={i} className={net ? "net" : "host"}>{c}</span>; }); };
  const newPrefix = info.ok ? Math.min(32, Math.max(info.prefix + 1, split || info.prefix + 2)) : 0;
  const subnets = info.ok && info.prefix < 32 ? splitSubnet(info.networkInt, info.prefix, newPrefix) : [];
  return <Shell locale={locale}>
    <div className="dk-grid">
      <Field label={tr("IPv4 address with /prefix or mask", "IPv4 地址 + /前缀或掩码")}><textarea className="dk-short dk-oneline" rows={1} value={input} spellCheck={false} onChange={e => { setInput(oneLine(e.target.value)); used(); }}/></Field>
      <Field label={tr("Prefix", "前缀长度")}><select value={info.ok ? info.prefix : 24} disabled={!info.ok} onChange={e => setPrefix(Number(e.target.value))}>{Array.from({ length: 33 }, (_, p) => <option key={p} value={p}>/{p} — {[24, 16, 8].includes(p) ? `${2 ** (32 - p) - 2} ${tr("hosts", "主机")}` : p >= 31 ? `${2 ** (32 - p)} ${tr(p === 31 ? "addresses (point-to-point)" : "address (single host)", p === 31 ? "个地址（点对点）" : "个地址（单主机）")}` : `${(2 ** (32 - p) - 2).toLocaleString()} ${tr("hosts", "主机")}`}</option>)}</select></Field>
    </div>
    <p className="dk-hint">{tr("Accepts 10.0.0.5/24, 10.0.0.5 255.255.255.0 or a bare address (/32).", "支持 10.0.0.5/24、10.0.0.5 255.255.255.0 或单个地址（/32）。")}</p>
    <div style={{ marginTop: 12 }}>
      {!info.ok ? <ErrorNote message={info.error}/> : <>
        <Summary detail={IP_TYPES[info.type][zh ? 1 : 0]}>{`${info.network}/${info.prefix} · ${info.usable.toLocaleString()} ${tr(info.usable === 1 ? "usable host" : "usable hosts", "个可用主机")}`}</Summary>
        <Rows locale={locale} rows={[
          { label: tr("Network", "网络地址"), value: info.network },
          { label: tr("Broadcast", "广播地址"), value: info.prefix >= 31 ? "—" : info.broadcast, copy: info.prefix < 31 },
          { label: tr("Usable range", "可用范围"), value: `${info.firstHost} – ${info.lastHost}`, hint: info.prefix === 31 ? tr("RFC 3021: both addresses are usable on a point-to-point link.", "RFC 3021：点对点链路两个地址都可用。") : undefined },
          { label: tr("Subnet mask", "子网掩码"), value: info.mask },
          { label: tr("Wildcard mask", "通配符掩码"), value: info.wildcard, hint: tr("Used in Cisco ACLs and OSPF.", "用于 Cisco ACL 和 OSPF。") },
          { label: tr("Total addresses", "地址总数"), value: info.total.toLocaleString(), copy: false },
        ]}/>
        <p className="dk-section-title">{tr("Binary (network bits highlighted)", "二进制（网络位高亮）")}</p>
        <div className="dk-bits dk-json">
          <div>{tr("Address", "地址")} &nbsp;{bits(info.addressInt, info.prefix)}</div>
          <div>{tr("Mask", "掩码")} &nbsp;&nbsp;&nbsp;{bits(info.maskInt, info.prefix)}</div>
          <div>{tr("Network", "网络")} &nbsp;{bits(info.networkInt, info.prefix)}</div>
        </div>
        {info.prefix < 32 && <>
          <p className="dk-section-title">{tr("Split into smaller subnets", "划分为更小的子网")}</p>
          <div className="dk-toolbar"><select value={newPrefix} onChange={e => setSplit(Number(e.target.value))} style={{ maxWidth: 320 }}>{Array.from({ length: Math.min(8, 32 - info.prefix) }, (_, i) => info.prefix + i + 1).map(p => <option key={p} value={p}>/{p} — {2 ** (p - info.prefix)} {tr("subnets", "个子网")} × {(2 ** (32 - p)).toLocaleString()} {tr("addresses", "个地址")}</option>)}</select></div>
          <div className="dk-table-wrap"><table className="dk-table dk-split"><thead><tr><th>{tr("Subnet", "子网")}</th><th>{tr("Usable hosts", "可用主机")}</th><th>{tr("Broadcast", "广播")}</th></tr></thead>
            <tbody>{subnets.map(s => <tr key={s.network}><td className="dk-mono">{s.network}</td><td className="dk-mono">{s.range}</td><td className="dk-mono">{s.broadcast}</td></tr>)}</tbody></table></div>
          {2 ** (newPrefix - info.prefix) > subnets.length && <p className="dk-hint">{tr(`Showing the first ${subnets.length}.`, `仅显示前 ${subnets.length} 个。`)}</p>}
        </>}
      </>}
    </div>
  </Shell>;
}

const PRESETS: [string, string, string][] = [["644", "Files: owner writes, everyone reads", "文件：所有者可写，其他人只读"], ["755", "Scripts & folders: everyone can run/enter", "脚本和目录：所有人可执行/进入"], ["600", "Private files (SSH keys, .env)", "私密文件（SSH 密钥、.env）"], ["700", "Private folders and scripts", "私密目录和脚本"], ["775", "Shared group folder", "团队共享目录"], ["777", "Everyone can do everything (avoid)", "所有人可读写执行（避免）"]];
export function ChmodTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse(), zh = locale === "zh";
  const [input, setInput] = useState("755");
  const parsed = useMemo(() => { try { return { ok: true as const, mode: parseMode(input) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [input]);
  const mode = parsed.ok ? parsed.mode : 0;
  const toggle = (bit: number) => { setInput(modeToOctal(mode ^ bit)); used(); };
  const who: [string, string, number][] = [["Owner (u)", "所有者 (u)", 6], ["Group (g)", "所属组 (g)", 3], ["Others (o)", "其他人 (o)", 0]];
  const perms: [string, string, number][] = [["Read", "读", 4], ["Write", "写", 2], ["Execute", "执行", 1]];
  const octal = modeToOctal(mode), symbolic = modeToSymbolic(mode);
  return <Shell locale={locale}>
    <div className="dk-grid">
      <div className="dk-stack">
        <Field label={tr("Octal or symbolic mode", "八进制或符号权限")}><input className="dk-input-mono" value={input} onChange={e => { setInput(e.target.value); used(); }} placeholder="755 · rwxr-xr-x" spellCheck={false}/></Field>
        {!parsed.ok && <ErrorNote message={parsed.error}/>}
        <table className="dk-perm"><thead><tr><th/>{perms.map(([en, cn]) => <th key={en}>{zh ? cn : en}</th>)}<th>{tr("Octal", "数值")}</th></tr></thead>
          <tbody>{who.map(([en, cn, shift]) => <tr key={en}><td>{zh ? cn : en}</td>{perms.map(([pen, , bit]) => <td key={pen}><input type="checkbox" className="dk-big-check" aria-label={`${en} ${pen}`} checked={Boolean(mode & (bit << shift))} onChange={() => toggle(bit << shift)}/></td>)}<td className="oct">{(mode >> shift) & 7}</td></tr>)}</tbody></table>
        <div className="dk-toolbar">{([[0o4000, "setuid"], [0o2000, "setgid"], [0o1000, tr("sticky", "粘滞位")]] as const).map(([bit, label]) => <label key={bit} className="dk-check"><input type="checkbox" checked={Boolean(mode & bit)} onChange={() => toggle(bit)}/>{label}</label>)}</div>
      </div>
      <div className="dk-stack">
        <Summary tone={mode & 2 ? "bad" : "ok"} detail={mode & 2 ? tr("World-writable: anyone on the system can modify this.", "所有人可写：系统上任何人都能修改。") : undefined}><span className="dk-mono">{octal} · -{symbolic}</span></Summary>
        <Rows locale={locale} rows={[
          { label: tr("Command", "命令"), value: `chmod ${octal} file` },
          { label: tr("Symbolic command", "符号命令"), value: `chmod ${modeToClauses(mode)} file` },
          { label: "ls -l", value: `-${symbolic}` },
        ]}/>
        <span className="dk-label">{tr("Common modes", "常用权限")}</span>
        <ul className="dk-list">{PRESETS.map(([value, en, cn]) => <li key={value}><button type="button" className="dk-linkish" onClick={() => { setInput(value); used(); }}><b className="dk-mono">{value}</b> {zh ? cn : en}</button></li>)}</ul>
      </div>
    </div>
  </Shell>;
}

const hexOf = (v: string) => { try { return rgbToHex(parseColor(v)); } catch { return "#000000"; } };
export function ColorContrastTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse();
  const [fg, setFg] = useState(devExamples.color || "#111827");
  const [bg, setBg] = useState("#ffffff");
  const parsed = useMemo(() => { try { return { ok: true as const, fg: parseColor(fg), bg: parseColor(bg) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [fg, bg]);
  const ratio = parsed.ok ? contrastRatio(parsed.fg, parsed.bg) : 0;
  const shown = Math.floor(ratio * 100) / 100; // WCAG: never round up into a pass
  const labels: Record<string, [string, string]> = { normal: ["Normal text", "正文文字"], large: ["Large text (24px, or 18.66px bold)", "大号文字（24px，或 18.66px 粗体）"], ui: ["UI components & graphics", "界面组件和图形"] };
  const colorField = (label: string, value: string, set: (v: string) => void) => <Field label={label}><span className="dk-color-field"><input type="color" value={hexOf(value)} onChange={e => { set(e.target.value); used(); }} aria-label={label}/><input className="dk-input-mono" value={value} onChange={e => { set(e.target.value); used(); }} spellCheck={false}/></span></Field>;
  const suggestions: [string, Rgb | null][] = parsed.ok && ratio < 7 ? [["AA", ratio < 4.5 ? suggestColor(parsed.fg, parsed.bg, 4.5) : null], ["AAA", suggestColor(parsed.fg, parsed.bg, 7)]] : [];
  const fmt = (rgb: Rgb) => { const [h, s, l] = rgbToHsl(rgb); return [rgbToHex(rgb), `rgb(${rgb.join(" ")})`, `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`]; };
  return <Shell locale={locale}>
    <div className="dk-swatch-row">
      {colorField(tr("Text colour", "文字颜色"), fg, setFg)}
      <button type="button" onClick={() => { setFg(bg); setBg(fg); used(); }} title={tr("Swap colours", "交换颜色")}>⇄</button>
      {colorField(tr("Background", "背景色"), bg, setBg)}
    </div>
    <div style={{ marginTop: 14 }}>
      {!parsed.ok ? <ErrorNote message={parsed.error}/> : <div className="dk-grid">
        <div className="dk-stack">
          <Summary tone={ratio >= 4.5 ? "ok" : ratio >= 3 ? "warn" : "bad"} detail={ratio >= 7 ? tr("Passes AAA for all text", "所有文字均达到 AAA") : ratio >= 4.5 ? tr("Passes AA for all text", "所有文字均达到 AA") : ratio >= 3 ? tr("Large text and UI only", "仅适用于大号文字和界面组件") : tr("Fails WCAG for text", "文字未达到 WCAG 要求")}><span className="dk-ratio">{shown.toFixed(2)}:1</span></Summary>
          <div className="dk-preview" style={{ color: rgbToHex(parsed.fg), background: rgbToHex(parsed.bg) }}>
            <span className="large">{tr("Large heading text", "大号标题文字")}</span>
            <span>{tr("Body text: the quick brown fox jumps over the lazy dog.", "正文文字：敏捷的棕色狐狸跳过了懒狗。")}</span>
            <span className="ui"><span>{tr("Button", "按钮")}</span>★</span>
          </div>
          <table className="dk-table"><thead><tr><th/><th>AA</th><th>AAA</th></tr></thead>
            <tbody>{WCAG.map(row => <tr key={row.key}><td>{tr(labels[row.key][0], labels[row.key][1])}</td>
              <td><span className={`dk-badge ${ratio >= row.aa ? "ok" : "bad"}`}>{ratio >= row.aa ? "✓" : "✗"} {row.aa}:1</span></td>
              <td>{row.aaa ? <span className={`dk-badge ${ratio >= row.aaa ? "ok" : "bad"}`}>{ratio >= row.aaa ? "✓" : "✗"} {row.aaa}:1</span> : "—"}</td></tr>)}</tbody></table>
        </div>
        <div className="dk-stack">
          {suggestions.filter(([, c]) => c).length > 0 && <>
            <span className="dk-label">{tr("Closest passing text colour (same hue)", "最接近的达标文字颜色（同色相）")}</span>
            <ul className="dk-list">{suggestions.map(([level, c]) => c && <li key={level}><span><i className="dk-chip" style={{ background: rgbToHex(c) }}/><b className="dk-mono">{rgbToHex(c)}</b> · {level} {contrastRatio(c, parsed.bg).toFixed(2)}:1</span><button type="button" onClick={() => { setFg(rgbToHex(c)); used(); }}>{tr("Use", "使用")}</button></li>)}</ul>
          </>}
          <span className="dk-label">{tr("Text colour formats", "文字颜色格式")}</span>
          <Rows locale={locale} rows={fmt(parsed.fg).map((value, i) => ({ label: ["HEX", "RGB", "HSL"][i], value }))}/>
          <p className="dk-hint">{tr("Ratios follow WCAG 2.2 relative luminance and are truncated, never rounded up.", "对比度按 WCAG 2.2 相对亮度计算，只截断不进位。")}</p>
        </div>
      </div>}
    </div>
  </Shell>;
}

const COMMON_PX = [10, 12, 14, 16, 18, 20, 24, 28, 32, 40, 48, 64];
const trimNum = (n: number) => String(Number(n.toFixed(4)));
export function PxRemTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse();
  const [root, setRoot] = useState("16");
  const [px, setPx] = useState("24");
  const [rem, setRem] = useState("1.5");
  const rootN = Number(root) > 0 ? Number(root) : 16;
  return <Shell locale={locale}>
    <div className="dk-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
      <Field label={tr("Pixels (px)", "像素（px）")}><input type="number" inputMode="decimal" value={px} onChange={e => { setPx(e.target.value); setRem(trimNum(Number(e.target.value) / rootN)); used(); }}/></Field>
      <Field label="rem"><input type="number" inputMode="decimal" value={rem} step="0.125" onChange={e => { setRem(e.target.value); setPx(trimNum(Number(e.target.value) * rootN)); used(); }}/></Field>
      <Field label={tr("Root font size (px)", "根字号（px）")}><input type="number" inputMode="decimal" value={root} onChange={e => { setRoot(e.target.value); const r = Number(e.target.value) > 0 ? Number(e.target.value) : 16; setRem(trimNum(Number(px) / r)); used(); }}/></Field>
    </div>
    <div style={{ marginTop: 14 }}>
      <Summary detail={tr(`at a ${rootN}px root (html { font-size })`, `根字号 ${rootN}px（html { font-size }）`)}>{`${trimNum(Number(px) || 0)}px = ${trimNum(Number(rem) || 0)}rem`}</Summary>
      <div className="dk-toolbar"><CopyButton text={`${trimNum(Number(rem) || 0)}rem`} locale={locale} label={`${trimNum(Number(rem) || 0)}rem`}/><CopyButton text={`${trimNum(Number(px) || 0)}px`} locale={locale} label={`${trimNum(Number(px) || 0)}px`}/></div>
      <div className="dk-table-wrap"><table className="dk-table"><thead><tr><th>px</th><th>rem</th><th/></tr></thead>
        <tbody>{COMMON_PX.map(v => <tr key={v} style={String(v) === px ? { background: "var(--il-subtle)" } : undefined}><td className="dk-mono">{v}px</td><td className="dk-mono">{trimNum(v / rootN)}rem</td><td style={{ width: "1%" }}><CopyButton text={`${trimNum(v / rootN)}rem`} locale={locale}/></td></tr>)}</tbody></table></div>
      <p className="dk-hint">{tr("rem follows the root font size, so text scales when users raise their browser's default size (16px unless changed).", "rem 跟随根字号，用户调大浏览器默认字号（默认 16px）时文字会随之放大。")}</p>
    </div>
  </Shell>;
}

const SPEEDS: [number, string, string, string][] = [[10, "Mbps", "Slow broadband / 4G", "慢速宽带 / 4G"], [50, "Mbps", "Typical 4G+/5G", "常见 4G+/5G"], [100, "Mbps", "Broadband", "家庭宽带"], [300, "Mbps", "Fast broadband / 5G", "快速宽带 / 5G"], [1, "Gbps", "Gigabit fibre", "千兆光纤"], [10, "Gbps", "10G LAN / data centre", "万兆局域网 / 数据中心"]];
export function DownloadTimeTool({ locale }: { locale: Locale }) {
  const tr = useTr(locale), used = useToolUse(), zh = locale === "zh";
  const [size, setSize] = useState("1024");
  const [sizeUnit, setSizeUnit] = useState("MB");
  const [speed, setSpeed] = useState("100");
  const [speedUnit, setSpeedUnit] = useState("Mbps");
  const [eff, setEff] = useState(0.9);
  const result = useMemo(() => { try { return { ok: true as const, seconds: transferSeconds(Number(size), sizeUnit, Number(speed), speedUnit, eff) }; } catch (e) { return { ok: false as const, error: (e as Error).message }; } }, [size, sizeUnit, speed, speedUnit, eff]);
  return <Shell locale={locale}>
    <div className="dk-grid">
      <Field label={tr("File size", "文件大小")}><span className="dk-color-field"><textarea className="dk-short dk-oneline" rows={1} value={size} onChange={e => { setSize(oneLine(e.target.value)); used(); }} aria-label={tr("File size", "文件大小")}/><select value={sizeUnit} onChange={e => setSizeUnit(e.target.value)} style={{ width: 100 }}>{Object.keys(SIZE_UNITS).map(u => <option key={u}>{u}</option>)}</select></span></Field>
      <Field label={tr("Connection speed", "网速")}><span className="dk-color-field"><input type="number" inputMode="decimal" value={speed} onChange={e => { setSpeed(e.target.value); used(); }} aria-label={tr("Connection speed", "网速")}/><select value={speedUnit} onChange={e => setSpeedUnit(e.target.value)} style={{ width: 100 }}>{Object.keys(SPEED_UNITS).map(u => <option key={u}>{u}</option>)}</select></span></Field>
    </div>
    <div className="dk-toolbar" style={{ marginTop: 10 }}>
      <label className="dk-check">{tr("Real-world efficiency", "实际效率")} <select value={eff} onChange={e => setEff(Number(e.target.value))} style={{ width: "auto" }}>
        <option value={1}>{tr("100% (theoretical)", "100%（理论值）")}</option><option value={0.9}>{tr("90% (wired, typical overhead)", "90%（有线，常见开销）")}</option><option value={0.7}>{tr("70% (Wi-Fi / busy line)", "70%（Wi-Fi / 繁忙线路）")}</option><option value={0.5}>{tr("50% (congested)", "50%（拥堵）")}</option>
      </select></label>
    </div>
    <div style={{ marginTop: 12 }}>
      {!result.ok ? <ErrorNote message={result.error}/> : <>
        <Summary detail={tr(`${Number(size).toLocaleString()} ${sizeUnit} at ${speed} ${speedUnit} ≈ ${(Number(speed) * SPEED_UNITS[speedUnit] * eff / 8e6).toLocaleString(undefined, { maximumFractionDigits: 2 })} MB/s`, `${Number(size).toLocaleString()} ${sizeUnit}，网速 ${speed} ${speedUnit} ≈ ${(Number(speed) * SPEED_UNITS[speedUnit] * eff / 8e6).toLocaleString(undefined, { maximumFractionDigits: 2 })} MB/s`)}>{humanDuration(result.seconds, zh)}</Summary>
        <div className="dk-table-wrap"><table className="dk-table"><thead><tr><th>{tr("Connection", "网络")}</th><th>{tr("Time", "耗时")}</th></tr></thead>
          <tbody>{SPEEDS.map(([s, u, en, cn]) => <tr key={`${s}${u}`}><td>{s} {u} <small style={{ color: "var(--il-muted)" }}>· {zh ? cn : en}</small></td><td className="dk-mono">{humanDuration(transferSeconds(Number(size) || 0, sizeUnit, s, u, eff), zh)}</td></tr>)}</tbody></table></div>
        <p className="dk-hint">{tr("Speeds are sold in bits (Mbps); files are measured in bytes. 1 byte = 8 bits, so 100 Mbps ≈ 12.5 MB/s. MB = 1,000,000 bytes; MiB = 1,048,576.", "网速以比特（Mbps）计，文件以字节计；1 字节 = 8 比特，所以 100 Mbps ≈ 12.5 MB/s。MB = 1,000,000 字节，MiB = 1,048,576 字节。")}</p>
      </>}
    </div>
  </Shell>;
}
