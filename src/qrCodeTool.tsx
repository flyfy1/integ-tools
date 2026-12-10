import { useMemo, useState } from "react";
import QRCode, { type QRCodeErrorCorrectionLevel } from "qrcode";
import { copy, type Locale } from "./i18n";
import "./qrCodeTool.css";
import { labels } from "./qrLabels";
import { emptyQrFields, qrPayload, type QrFields, type QrKind } from "./devkit/qr.ts";

type Level = Extract<QRCodeErrorCorrectionLevel, "L" | "M" | "Q" | "H">;
type Logo = { url: string; name: string };

const initialValue = "https://tools.integ.life/";
// A centred logo covers up to ~5% of the modules; level H (30% recovery) keeps it scannable.
const LOGO_SHARE = 0.22;

export function createQrSvg(value: string, level: Level, margin: number, foreground: string, background: string, logo?: string) {
  const code = QRCode.create(value, { errorCorrectionLevel: level });
  const moduleCount = code.modules.size;
  const safeMargin = Math.max(0, Math.min(16, Math.round(margin)));
  const viewSize = moduleCount + safeMargin * 2;
  let path = "";
  for (let row = 0; row < moduleCount; row += 1) {
    let start = -1;
    for (let col = 0; col <= moduleCount; col += 1) {
      const dark = col < moduleCount && Boolean(code.modules.get(row, col));
      if (dark && start < 0) start = col;
      if (!dark && start >= 0) {
        path += `M${start + safeMargin} ${row + safeMargin}h${col - start}v1H${start + safeMargin}z`;
        start = -1;
      }
    }
  }
  const box = logoBox(moduleCount, viewSize);
  const logoSvg = logo ? `<rect x="${box.pad}" y="${box.pad}" width="${box.padSize}" height="${box.padSize}" rx="1" fill="${background}"/><image href="${logo}" x="${box.x}" y="${box.x}" width="${box.size}" height="${box.size}" preserveAspectRatio="xMidYMid meet"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${background}"/><path d="${path}" fill="${foreground}"/>${logoSvg}</svg>`;
  return { svg, path, moduleCount, viewSize };
}
/** Logo square centred on the code, with a one-module quiet pad around it. */
function logoBox(moduleCount: number, viewSize: number) {
  const size = Math.max(3, Math.round(moduleCount * LOGO_SHARE)), padSize = size + 2;
  return { size, x: (viewSize - size) / 2, padSize, pad: (viewSize - padSize) / 2 };
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const tr = (locale: Locale, en: string, zh: string) => locale === "zh" ? zh : en;

export function QrCodeTool({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const q = labels[locale];
  const [kind, setKind] = useState<QrKind>("text");
  const [fields, setFields] = useState<QrFields>({ ...emptyQrFields, text: initialValue });
  const [level, setLevel] = useState<Level>("M");
  const [imageSize, setImageSize] = useState(512);
  const [margin, setMargin] = useState(4);
  const [foreground, setForeground] = useState("#14201d");
  const [background, setBackground] = useState("#ffffff");
  const [logo, setLogo] = useState<Logo | null>(null);
  const value = qrPayload(kind, fields);
  const set = (patch: Partial<QrFields>) => setFields({ ...fields, ...patch });

  const generated = useMemo(() => {
    if (!value.trim()) return { error: "" } as const;
    try {
      return { ...createQrSvg(value, level, margin, foreground, background, logo?.url), error: "" } as const;
    } catch {
      return { error: q.error } as const;
    }
  }, [value, level, margin, foreground, background, logo, q.error]);

  const reset = () => {
    setKind("text");
    setFields({ ...emptyQrFields, text: initialValue });
    setLevel("M");
    setImageSize(512);
    setMargin(4);
    setForeground("#14201d");
    setBackground("#ffffff");
    setLogo(null);
  };

  const chooseLogo = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { setLogo({ url: String(reader.result), name: file.name }); setLevel("H"); };
    reader.readAsDataURL(file);
  };

  const downloadSvg = () => {
    if (!("svg" in generated)) return;
    saveBlob(new Blob([generated.svg], { type: "image/svg+xml;charset=utf-8" }), "qr-code.svg");
  };

  const downloadPng = async () => {
    if (!("svg" in generated)) return;
    if (logo) {
      // Rasterise the SVG (with the embedded logo) at the chosen size.
      const image = new Image();
      const url = URL.createObjectURL(new Blob([generated.svg], { type: "image/svg+xml;charset=utf-8" }));
      await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = reject; image.src = url; });
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = imageSize;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.imageSmoothingEnabled = false;
      context.drawImage(image, 0, 0, imageSize, imageSize);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => { if (blob) saveBlob(blob, `qr-code-${imageSize}.png`); }, "image/png");
      return;
    }
    const dataUrl = await QRCode.toDataURL(value, {
      type: "image/png",
      width: imageSize,
      margin: Math.max(0, Math.min(16, Math.round(margin))),
      errorCorrectionLevel: level,
      color: { dark: `${foreground}ff`, light: `${background}ff` },
    });
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `qr-code-${imageSize}.png`;
    link.click();
  };

  const kinds: [QrKind, string][] = [["text", tr(locale, "Link / text", "链接 / 文本")], ["wifi", "Wi-Fi"], ["email", tr(locale, "Email", "邮件")], ["phone", tr(locale, "Phone", "电话")], ["sms", "SMS"]];
  const box = "svg" in generated ? logoBox(generated.moduleCount, generated.viewSize) : null;

  return <section className="workbench qr-workbench">
    <div className="work-head"><b>{t.local}</b><span>● {t.noUpload}</span></div>
    <div className="qr-layout">
      <div className="qr-controls qr-main">
        <div className="qr-kinds" role="radiogroup" aria-label={tr(locale, "Content type", "内容类型")}>
          {kinds.map(([k, label]) => <button type="button" key={k} role="radio" aria-checked={kind === k} className={kind === k ? "active" : ""} onClick={() => setKind(k)}>{label}</button>)}
        </div>
        {kind === "text" && <label className="qr-content">{q.content}<textarea value={fields.text} onChange={event => set({ text: event.target.value })} placeholder={q.placeholder} spellCheck={false}/></label>}
        {kind === "wifi" && <div className="qr-fields">
          <label>{tr(locale, "Network name (SSID)", "网络名称（SSID）")}<input value={fields.ssid} onChange={e => set({ ssid: e.target.value })} autoComplete="off"/></label>
          <label>{tr(locale, "Password", "密码")}<input value={fields.password} onChange={e => set({ password: e.target.value })} disabled={fields.security === "nopass"} autoComplete="off" spellCheck={false}/></label>
          <label>{tr(locale, "Security", "加密方式")}<select value={fields.security} onChange={e => set({ security: e.target.value as QrFields["security"] })}><option value="WPA">WPA / WPA2 / WPA3</option><option value="WEP">WEP</option><option value="nopass">{tr(locale, "None (open)", "无（开放网络）")}</option></select></label>
          <label className="qr-check"><input type="checkbox" checked={fields.hidden} onChange={e => set({ hidden: e.target.checked })}/>{tr(locale, "Hidden network", "隐藏网络")}</label>
          <p className="qr-hint">{tr(locale, "Guests scan with the phone camera to join — no typing. The password stays in this page.", "访客用手机相机扫码即可连网，无需输入密码。密码只保留在本页。")}</p>
        </div>}
        {kind === "email" && <div className="qr-fields">
          <label>{tr(locale, "Email address", "邮箱地址")}<input type="email" value={fields.email} onChange={e => set({ email: e.target.value })}/></label>
          <label>{tr(locale, "Subject", "主题")}<input value={fields.subject} onChange={e => set({ subject: e.target.value })}/></label>
          <label>{tr(locale, "Message", "正文")}<textarea value={fields.body} onChange={e => set({ body: e.target.value })}/></label>
        </div>}
        {(kind === "phone" || kind === "sms") && <div className="qr-fields">
          <label>{tr(locale, "Phone number (with country code)", "电话号码（含国家区号）")}<input type="tel" value={fields.phone} onChange={e => set({ phone: e.target.value })} placeholder="+65 6123 4567"/></label>
          {kind === "sms" && <label>{tr(locale, "Message", "短信内容")}<textarea value={fields.message} onChange={e => set({ message: e.target.value })}/></label>}
        </div>}
      </div>
      <div className="qr-preview" aria-live="polite">
        {"svg" in generated && box ? <>
          <svg className="qr-code-preview" viewBox={`0 0 ${generated.viewSize} ${generated.viewSize}`} role="img" aria-label={q.ready} shapeRendering="crispEdges">
            <rect width="100%" height="100%" fill={background}/>
            <path d={generated.path} fill={foreground}/>
            {logo && <><rect x={box.pad} y={box.pad} width={box.padSize} height={box.padSize} rx={1} fill={background}/><image href={logo.url} x={box.x} y={box.x} width={box.size} height={box.size} preserveAspectRatio="xMidYMid meet"/></>}
          </svg>
          <div className="qr-status"><strong>{q.ready}</strong><span>{generated.moduleCount} × {generated.moduleCount} {q.modules}</span></div>
        </> : <div className="qr-empty">{generated.error || q.placeholder}</div>}
      </div>
      <div className="qr-controls qr-settings">
        <div className="qr-options">
          <label>{q.correction}<select value={level} onChange={event => setLevel(event.target.value as Level)}><option value="L">L · 7%</option><option value="M">M · 15%</option><option value="Q">Q · 25%</option><option value="H">H · 30%</option></select></label>
          <label>{q.size}<select value={imageSize} onChange={event => setImageSize(Number(event.target.value))}><option value="256">256 × 256</option><option value="512">512 × 512</option><option value="1024">1024 × 1024</option><option value="2048">2048 × 2048</option></select></label>
          <label>{q.margin}<input type="number" min="0" max="16" value={margin} onChange={event => setMargin(Number(event.target.value))}/></label>
          <label>{q.foreground}<span className="color-input"><input type="color" value={foreground} onChange={event => setForeground(event.target.value)}/><span>{foreground.toUpperCase()}</span></span></label>
          <label>{q.background}<span className="color-input"><input type="color" value={background} onChange={event => setBackground(event.target.value)}/><span>{background.toUpperCase()}</span></span></label>
          <label>{tr(locale, "Centre logo", "中心 Logo")}<span className="qr-logo">
            <input type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" onChange={e => { chooseLogo(e.target.files?.[0]); e.target.value = ""; }} aria-label={tr(locale, "Choose a logo image", "选择 Logo 图片")}/>
            <span>{logo ? logo.name : tr(locale, "Choose image…", "选择图片…")}</span>
            {logo && <button type="button" onClick={() => setLogo(null)}>{tr(locale, "Remove", "移除")}</button>}
          </span></label>
        </div>
        <p className="qr-hint">{logo ? (level === "H" ? tr(locale, "Logo added: error correction is set to H so the code still scans. Test it with your phone before printing.", "已添加 Logo：纠错级别设为 H 以保证可识别，打印前请先用手机测试。") : tr(locale, "With a logo, use error correction H — lower levels may not scan.", "带 Logo 时请使用 H 级纠错，较低级别可能无法识别。")) : q.hint}</p>
      </div>
    </div>
    <div className="qr-actions">
      <button className="primary" disabled={!("svg" in generated)} onClick={downloadPng}>{q.downloadPng}</button>
      <button disabled={!("svg" in generated)} onClick={downloadSvg}>{q.downloadSvg}</button>
      <button onClick={reset}>{t.reset}</button>
    </div>
  </section>;
}
