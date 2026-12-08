import { useMemo, useState } from "react";
import QRCode, { type QRCodeErrorCorrectionLevel } from "qrcode";
import { copy, type Locale } from "./i18n";
import "./qrCodeTool.css";
import { labels } from "./qrLabels";

type Level = Extract<QRCodeErrorCorrectionLevel, "L" | "M" | "Q" | "H">;


const initialValue = "https://tools.integ.life/";

export function createQrSvg(value: string, level: Level, margin: number, foreground: string, background: string) {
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
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="${background}"/><path d="${path}" fill="${foreground}"/></svg>`;
  return { svg, path, moduleCount, viewSize };
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function QrCodeTool({ locale }: { locale: Locale }) {
  const t = copy[locale];
  const q = labels[locale];
  const [value, setValue] = useState(initialValue);
  const [level, setLevel] = useState<Level>("M");
  const [imageSize, setImageSize] = useState(512);
  const [margin, setMargin] = useState(4);
  const [foreground, setForeground] = useState("#14201d");
  const [background, setBackground] = useState("#ffffff");

  const generated = useMemo(() => {
    if (!value.trim()) return { error: "" } as const;
    try {
      return { ...createQrSvg(value, level, margin, foreground, background), error: "" } as const;
    } catch {
      return { error: q.error } as const;
    }
  }, [value, level, margin, foreground, background, q.error]);

  const reset = () => {
    setValue(initialValue);
    setLevel("M");
    setImageSize(512);
    setMargin(4);
    setForeground("#14201d");
    setBackground("#ffffff");
  };

  const downloadSvg = () => {
    if (!("svg" in generated)) return;
    saveBlob(new Blob([generated.svg], { type: "image/svg+xml;charset=utf-8" }), "qr-code.svg");
  };

  const downloadPng = async () => {
    if (!("svg" in generated)) return;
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

  return <section className="workbench qr-workbench">
    <div className="work-head"><b>{t.local}</b><span>● {t.noUpload}</span></div>
    <div className="qr-layout">
      <div className="qr-controls">
        <label className="qr-content">{q.content}<textarea value={value} onChange={event => setValue(event.target.value)} placeholder={q.placeholder} spellCheck={false}/></label>
        <div className="qr-options">
          <label>{q.correction}<select value={level} onChange={event => setLevel(event.target.value as Level)}><option value="L">L · 7%</option><option value="M">M · 15%</option><option value="Q">Q · 25%</option><option value="H">H · 30%</option></select></label>
          <label>{q.size}<select value={imageSize} onChange={event => setImageSize(Number(event.target.value))}><option value="256">256 × 256</option><option value="512">512 × 512</option><option value="1024">1024 × 1024</option></select></label>
          <label>{q.margin}<input type="number" min="0" max="16" value={margin} onChange={event => setMargin(Number(event.target.value))}/></label>
          <label>{q.foreground}<span className="color-input"><input type="color" value={foreground} onChange={event => setForeground(event.target.value)}/><span>{foreground.toUpperCase()}</span></span></label>
          <label>{q.background}<span className="color-input"><input type="color" value={background} onChange={event => setBackground(event.target.value)}/><span>{background.toUpperCase()}</span></span></label>
        </div>
        <p className="qr-hint">{q.hint}</p>
      </div>
      <div className="qr-preview" aria-live="polite">
        {"svg" in generated ? <>
          <svg className="qr-code-preview" viewBox={`0 0 ${generated.viewSize} ${generated.viewSize}`} role="img" aria-label={q.ready} shapeRendering="crispEdges">
            <rect width="100%" height="100%" fill={background}/>
            <path d={generated.path} fill={foreground}/>
          </svg>
          <div className="qr-status"><strong>{q.ready}</strong><span>{generated.moduleCount} × {generated.moduleCount} {q.modules}</span></div>
        </> : <div className="qr-empty">{generated.error || q.placeholder}</div>}
      </div>
    </div>
    <div className="qr-actions">
      <button className="primary" disabled={!("svg" in generated)} onClick={downloadPng}>{q.downloadPng}</button>
      <button disabled={!("svg" in generated)} onClick={downloadSvg}>{q.downloadSvg}</button>
      <button onClick={reset}>{t.reset}</button>
    </div>
  </section>;
}
