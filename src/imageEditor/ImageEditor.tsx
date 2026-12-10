// The image editor: one image, a live preview, five panels (crop, adjust, resize, background,
// export), undo/redo and a full-resolution export encoded in a worker. Nothing leaves the browser.
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { Locale } from "../i18n";
import { Seg, Shell, useToolUse } from "../devkit/ui";
import { labels, type IeLabels } from "./labels";
import { Icon, type IconName } from "./icons";
import * as M from "./model";
import { canvasFilters, copyPng, DecodeError, Encoder, loadImage, makeCanvas, sampleLandscape, sampleLogo, saveBlob, writableFormats, type EncodeResult, type Loaded } from "./engine";
import { renderOriented, renderOutput } from "./render";
import "./imageEditor.css";

type Tab = "crop" | "adjust" | "resize" | "background" | "export";
type Hist = { past: M.Recipe[]; present: M.Recipe; future: M.Recipe[] };
type Result = { key: string; out: EncodeResult | null };
type Gesture = { mode: "move" | "draw" | M.Handle; start: M.Rect; px: number; py: number; ax: number; ay: number; k: number; key: string; moved: boolean };

const tabIcons: Record<Tab, IconName> = { crop: "crop", adjust: "adjust", resize: "resize", background: "background", export: "export" };
const ratioIds = ["free", "original", "1:1", "4:5", "5:4", "3:4", "4:3", "2:3", "3:2", "9:16", "16:9"];
const swatches = ["#ffffff", "#000000", "#f4f0e7", "#e8eef7", "#fde7e4", "#1f2937"];
const padRatios: [string, number | null][] = [["none", null], ["1:1", 1], ["4:5", 4 / 5], ["9:16", 9 / 16], ["16:9", 16 / 9]];
const handles: M.Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const same = (a: M.Recipe, b: M.Recipe) => JSON.stringify(a) === JSON.stringify(b);
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
const px = (w: number, h: number) => `${w} × ${h}`;

/** Typing targets keep their own keys and paste. */
function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el || !el.closest) return false;
  if (el.closest("integ-comments, [contenteditable=''], [contenteditable='true'], textarea, select")) return true;
  return el.tagName === "INPUT" && !["range", "checkbox", "radio", "button", "color", "file"].includes((el as HTMLInputElement).type);
}

export function ImageEditor({ locale }: { locale: Locale }) {
  const L = labels[locale];
  const used = useToolUse();
  const [img, setImg] = useState<Loaded | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hist, setHist] = useState<Hist>({ past: [], present: M.initialRecipe, future: [] });
  const [tab, setTab] = useState<Tab>("crop");
  const [format, setFormat] = useState<M.Format>("jpeg");
  const [quality, setQuality] = useState(85);
  const [writable, setWritable] = useState<Record<M.Format, boolean>>({ png: true, jpeg: true, webp: true, avif: false });
  const [result, setResult] = useState<Result | null>(null);
  const [holding, setHolding] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [encoder, setEncoder] = useState<Encoder | null>(null);
  const merge = useRef<{ key: string; t: number } | null>(null);
  const r = hist.present;

  // ---- history ------------------------------------------------------------------------------
  /** Change the recipe. Changes with the same key in quick succession (a slider drag, one crop gesture) are one undo step. */
  const apply = useCallback((fn: (r: M.Recipe) => M.Recipe, key?: string) => {
    const now = performance.now(), last = merge.current;
    const joined = Boolean(key) && last?.key === key && now - last!.t < 1000;
    merge.current = key ? { key, t: now } : null;
    setHist(h => {
      const next = fn(h.present);
      if (same(next, h.present)) return h;
      return joined ? { ...h, present: next, future: [] } : { past: [...h.past, h.present].slice(-80), present: next, future: [] };
    });
  }, []);
  const undo = useCallback(() => { merge.current = null; setHist(h => h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] } : h); }, []);
  const redo = useCallback(() => { merge.current = null; setHist(h => h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) } : h); }, []);

  // ---- opening ------------------------------------------------------------------------------
  const open = useCallback(async (blob: Blob, name: string) => {
    setLoading(true); setError(null);
    try {
      const loaded = await loadImage(blob, name);
      const formats = await writableFormats();
      let enc = encoder;
      if (!enc) { enc = new Encoder(); setEncoder(enc); }
      await enc.setSource(loaded);
      setImg(prev => { if (prev && prev !== loaded) { prev.bitmap.close(); if (prev.preview !== prev.bitmap) prev.preview.close(); } return loaded; });
      setWritable(formats);
      setFormat(M.defaultFormat(loaded.format, loaded.alpha, formats.webp));
      setQuality(85);
      setHist({ past: [], present: M.initialRecipe, future: [] });
      merge.current = null;
      setResult(null);
      setTab("crop");
    } catch (e) {
      setError(e instanceof DecodeError ? (e.kind === "heic" ? L.errHeic : e.kind === "type" ? L.errType : L.errDecode) : L.errDecode);
    } finally { setLoading(false); }
  }, [encoder, L]);
  const openFile = (file?: File | null) => { if (!file) return; used(); void open(file, file.name || "image"); };
  const openSample = async (kind: "photo" | "logo") => { used(); setLoading(true); try { await open(await (kind === "photo" ? sampleLandscape() : sampleLogo()), kind === "photo" ? "sample-photo.jpg" : "sample-logo.png"); } catch { setLoading(false); } };

  useEffect(() => () => encoder?.dispose(), [encoder]);

  // ---- export / size estimate ---------------------------------------------------------------
  const plan = img ? M.exportPlan(img.w, img.h, r) : null;
  const matte = format === "jpeg" ? "#ffffff" : null;
  const resultKey = img ? JSON.stringify([img.name, img.size, r, format, quality]) : "";
  const encodeNow = useCallback((fmt: M.Format, q: number) => {
    if (!img || !encoder) return Promise.reject(new Error("no image"));
    const p = M.exportPlan(img.w, img.h, r);
    return encoder.encode({ recipe: r, format: fmt, quality: q / 100, matte: fmt === "jpeg" ? "#ffffff" : null }, p.outScale);
  }, [img, encoder, r]);
  useEffect(() => {
    if (!img || !encoder) return;
    let live = true;
    const id = setTimeout(() => {
      encodeNow(format, quality).then(out => { if (live) setResult({ key: resultKey, out }); }, () => { if (live) setResult({ key: resultKey, out: null }); });
    }, 350);
    return () => { live = false; clearTimeout(id); };
  }, [img, encoder, encodeNow, format, quality, resultKey]);
  const estimating = result?.key !== resultKey;
  const fresh = !estimating ? result!.out : null;

  const download = useCallback(async () => {
    if (!img) return;
    used();
    const res = fresh ?? await encodeNow(format, quality).catch(() => null);
    if (!res) return;
    saveBlob(res.blob, M.outputFilename(img.name, M.formatOfMime(res.blob.type), res.w, res.h));
  }, [img, fresh, encodeNow, format, quality, used]);
  const copyImage = async () => {
    used();
    try { await copyPng(encodeNow("png", 100).then(res => res.blob)); setToast(L.copied); } catch { setToast(L.copyFailed); }
  };
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 2200); return () => clearTimeout(id); }, [toast]);

  // ---- edits --------------------------------------------------------------------------------
  const rotate = useCallback((dir: 1 | -1) => { if (img) apply(x => M.rotateRecipe(x, dir, img.w, img.h)); }, [img, apply]);
  const flip = (axis: "h" | "v") => { if (img) apply(x => M.flipInView(x, axis, img.w, img.h)); };
  const resetAll = () => { merge.current = null; setHist(h => same(h.present, M.initialRecipe) ? h : { past: [...h.past, h.present], present: M.initialRecipe, future: [] }); };

  // ---- global keys, paste ---------------------------------------------------------------------
  const keys = useRef({ undo, redo, rotate, download, has: false });
  useEffect(() => { keys.current = { undo, redo, rotate, download, has: Boolean(img) }; });
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = keys.current;
      if (!k.has || isTyping(e.target) || e.altKey) return;
      const mod = e.metaKey || e.ctrlKey, key = e.key.toLowerCase();
      if (mod && key === "z") { e.preventDefault(); if (e.shiftKey) k.redo(); else k.undo(); }
      else if (mod && key === "y") { e.preventDefault(); k.redo(); }
      else if (mod && key === "s") { e.preventDefault(); void k.download(); }
      else if (!mod && key === "r") { e.preventDefault(); k.rotate(e.shiftKey ? -1 : 1); }
      else if (!mod && e.key === "\\") { e.preventDefault(); setHolding(true); }
    };
    const up = (e: KeyboardEvent) => { if (e.key === "\\") setHolding(false); };
    const blur = () => setHolding(false);
    addEventListener("keydown", down); addEventListener("keyup", up); addEventListener("blur", blur);
    return () => { removeEventListener("keydown", down); removeEventListener("keyup", up); removeEventListener("blur", blur); };
  }, []);
  const openRef = useRef(openFile);
  useEffect(() => { openRef.current = openFile; });
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      if (isTyping(e.target)) return;
      const file = [...(e.clipboardData?.files ?? [])].find(f => f.type.startsWith("image/"));
      if (!file) return;
      e.preventDefault();
      openRef.current(new File([file], file.name && file.name !== "image.png" ? file.name : "pasted-image.png", { type: file.type }));
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, []);

  // ---- drag and drop on the whole editor ------------------------------------------------------
  const hasFiles = (e: DragEvent) => [...e.dataTransfer.types].includes("Files");
  const onDragOver = (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; setDragOver(true); };
  const onDragLeave = (e: DragEvent) => { if (!(e.currentTarget as Node).contains(e.relatedTarget as Node | null)) setDragOver(false); };
  const onDrop = (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); setDragOver(false); openFile([...e.dataTransfer.files].find(f => f.type.startsWith("image/") || /\.(hei[cf]|svg|avif)$/i.test(f.name)) ?? e.dataTransfer.files[0]); };

  const dropOverlay = dragOver && <div className="ie-dropping" aria-hidden="true"><Icon name="upload" size={28}/><b>{img ? L.dropToReplace : L.dropTitle}</b></div>;

  if (!img) {
    return <Shell locale={locale} className="ie ie-is-empty" privacy={L.privacy}>
      <div className={`ie-empty ${dragOver ? "is-over" : ""}`} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop} aria-busy={loading}>
        <div className="ie-empty-art" aria-hidden="true"><Icon name="image" size={34}/></div>
        <h3>{loading ? L.loading : L.dropTitle}</h3>
        <label className={`ie-btn ie-primary ie-choose ${loading ? "is-busy" : ""}`}>
          <input type="file" accept="image/*,.heic,.heif,.svg,.avif" onChange={(e: ChangeEvent<HTMLInputElement>) => { openFile(e.target.files?.[0]); e.target.value = ""; }} disabled={loading}/>
          <Icon name="upload"/>{L.choose}
        </label>
        <p className="ie-empty-sub"><span className="ie-desktop-only">{L.pasteHint} · </span>{L.formats}</p>
        {error && <p className="ie-error" role="alert">{error}</p>}
        <p className="ie-samples">{L.trySample} <button type="button" onClick={() => openSample("photo")} disabled={loading}>{L.sampleLandscape}</button> · <button type="button" onClick={() => openSample("logo")} disabled={loading}>{L.sampleLogo}</button></p>
        {dropOverlay}
      </div>
    </Shell>;
  }

  const o = M.orientedSize(img.w, img.h, r.turns);
  const geo = M.outputGeometry(img.w, img.h, r);
  const ratio = M.presetRatio(r.aspect, o.w, o.h);
  const outW = plan?.w ?? geo.pad.W, outH = plan?.h ?? geo.pad.H;
  const fmtLabel = (f: M.Format) => f === "jpeg" ? "JPEG" : f === "webp" ? "WebP" : f.toUpperCase();
  const realFormat = fresh ? M.formatOfMime(fresh.blob.type) : format;

  return <Shell locale={locale} className="ie" privacy={L.privacy}>
    <div className="ie-layout" onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      <div className="ie-toolbar" role="toolbar">
        <ToolButton icon="undo" label={L.undo} onClick={undo} disabled={!hist.past.length} kbd="⌘Z"/>
        <ToolButton icon="redo" label={L.redo} onClick={redo} disabled={!hist.future.length} kbd="⇧⌘Z"/>
        <button type="button" className={`ie-btn ie-icon-btn ie-compare ${holding ? "is-on" : ""}`} aria-pressed={holding} title={L.holdCompare} aria-label={`${L.compare}: ${L.holdCompare}`}
          onPointerDown={e => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); setHolding(true); }}
          onPointerUp={() => setHolding(false)} onPointerCancel={() => setHolding(false)} onLostPointerCapture={() => setHolding(false)}
          onKeyDown={e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); setHolding(true); } }} onKeyUp={() => setHolding(false)} onContextMenu={e => e.preventDefault()}>
          <Icon name="compare"/><span className="ie-btn-text">{L.compare}</span>
        </button>
        <ToolButton icon="reset" label={L.reset} onClick={resetAll} disabled={same(r, M.initialRecipe)}/>
        <span className="ie-spacer"/>
        <label className="ie-btn ie-icon-btn ie-replace" title={L.replace}>
          <input type="file" accept="image/*,.heic,.heif,.svg,.avif" aria-label={L.replace} onChange={e => { openFile(e.target.files?.[0]); e.target.value = ""; }}/>
          <Icon name="image"/><span className="ie-btn-text">{L.replace}</span>
        </label>
        <button type="button" className="ie-btn ie-primary ie-download" onClick={download}>
          <Icon name="export"/><span>{L.download}</span>{fresh ? <small>{M.formatBytes(fresh.blob.size)}</small> : <small className="is-pending">{fmtLabel(format)}</small>}
        </button>
      </div>

      <Stage img={img} r={r} view={holding ? "original" : tab === "crop" ? "crop" : "output"} ratio={ratio} apply={apply} L={L}/>

      <div className="ie-panel">
        <div className="ie-tabs" role="tablist">
          {(Object.keys(tabIcons) as Tab[]).map(id => <button type="button" key={id} role="tab" id={`ie-tab-${id}`} aria-selected={tab === id} aria-controls="ie-tabpanel" className={tab === id ? "active" : ""} onClick={() => setTab(id)}>
            <Icon name={tabIcons[id]}/><span>{L.tabs[id]}</span>
          </button>)}
        </div>
        <div className="ie-tabpanel" id="ie-tabpanel" role="tabpanel" aria-labelledby={`ie-tab-${tab}`}>
          {img.reduced && <p className="ie-note">{fill(L.reducedNote, { size: px(img.w, img.h) })}</p>}

          {tab === "crop" && <>
            <Section title={L.aspect}>
              <div className="ie-chips ie-ratios">
                {ratioIds.map(id => <button type="button" key={id} className={r.aspect === id ? "active" : ""} aria-pressed={r.aspect === id} onClick={() => apply(x => M.setAspect(x, id, img.w, img.h))}>
                  {id !== "free" && id !== "original" && <RatioGlyph id={id}/>}{id === "free" ? L.free : id === "original" ? L.original : id}
                </button>)}
              </div>
            </Section>
            <Section title={L.rotateFlip}>
              <div className="ie-row">
                <ToolButton icon="rotateLeft" label={L.rotateLeft} onClick={() => rotate(-1)} kbd="⇧R"/>
                <ToolButton icon="rotateRight" label={L.rotateRight} onClick={() => rotate(1)} kbd="R"/>
                <ToolButton icon="flipH" label={L.flipH} onClick={() => flip("h")}/>
                <ToolButton icon="flipV" label={L.flipV} onClick={() => flip("v")}/>
              </div>
            </Section>
            <Section title={L.social}>
              <div className="ie-social">
                {M.aspectPresets.filter(p => p.social).map(p => <button type="button" key={p.id} className={r.aspect === p.id ? "active" : ""} aria-pressed={r.aspect === p.id} onClick={() => apply(x => M.setAspect(x, p.id, img.w, img.h))}>
                  <RatioGlyph id={p.id} ratio={p.ratio!}/><span>{L.socialNames[p.id]}</span><small>{p.label}</small>
                </button>)}
              </div>
            </Section>
            <div className="ie-readout">
              <span>{L.cropSize} <b>{px(geo.crop.w, geo.crop.h)}</b> px</span>
              <button type="button" className="ie-link" onClick={() => apply(x => M.withCrop({ ...x, aspect: "free" }, null, img.w, img.h))} disabled={!r.crop && r.aspect === "free"}>{L.resetCrop}</button>
            </div>
            <p className="ie-hint"><span className="ie-desktop-only">{L.cropHint}</span><span className="ie-touch-only">{L.cropHintTouch}</span></p>
          </>}

          {tab === "adjust" && <>
            <Slider label={L.brightness} value={r.adjust.brightness} min={0} max={200} def={100} signed onChange={v => apply(x => ({ ...x, adjust: { ...x.adjust, brightness: v } }), "brightness")}/>
            <Slider label={L.contrast} value={r.adjust.contrast} min={0} max={200} def={100} signed onChange={v => apply(x => ({ ...x, adjust: { ...x.adjust, contrast: v } }), "contrast")}/>
            <Slider label={L.saturation} value={r.adjust.saturation} min={0} max={200} def={100} signed onChange={v => apply(x => ({ ...x, adjust: { ...x.adjust, saturation: v } }), "saturation")}/>
            <label className="ie-check"><input type="checkbox" checked={r.adjust.grayscale} onChange={e => apply(x => ({ ...x, adjust: { ...x.adjust, grayscale: e.target.checked } }))}/>{L.grayscale}</label>
            <div className="ie-readout">
              <span className="ie-hint ie-desktop-only">{L.adjustHint}</span>
              <button type="button" className="ie-link" onClick={() => apply(x => ({ ...x, adjust: M.neutralAdjust }))} disabled={M.isNeutral(r.adjust)}>{L.resetAdjust}</button>
            </div>
          </>}

          {tab === "resize" && <ResizePanel L={L} r={r} crop={geo.crop} apply={apply}/>}

          {tab === "background" && <>
            <Section title={L.bgColor}>
              <div className="ie-swatches">
                <button type="button" className={`ie-swatch ie-swatch-none ${r.bg === null ? "active" : ""}`} aria-pressed={r.bg === null} title={L.transparent} aria-label={L.transparent} onClick={() => apply(x => ({ ...x, bg: null }))}/>
                {swatches.map(c => <button type="button" key={c} className={`ie-swatch ${r.bg === c ? "active" : ""}`} aria-pressed={r.bg === c} style={{ background: c }} title={c} aria-label={c} onClick={() => apply(x => ({ ...x, bg: c }))}/>)}
                <label className={`ie-swatch ie-swatch-custom ${r.bg && !swatches.includes(r.bg) ? "active" : ""}`} title={L.custom} style={r.bg && !swatches.includes(r.bg) ? { background: r.bg } : undefined}>
                  <input type="color" aria-label={L.custom} value={r.bg ?? "#ffffff"} onChange={e => apply(x => ({ ...x, bg: M.normalizeHex(e.target.value) }), "bg")}/>
                  {!(r.bg && !swatches.includes(r.bg)) && <Icon name="plus" size={16}/>}
                </label>
                <span className="ie-swatch-name">{r.bg ?? L.transparent}</span>
              </div>
            </Section>
            <Section title={L.padTo}>
              <div className="ie-chips">
                {padRatios.map(([id, v]) => <button type="button" key={id} className={r.padRatio === v ? "active" : ""} aria-pressed={r.padRatio === v} onClick={() => apply(x => ({ ...x, padRatio: v }))}>{v && <RatioGlyph id={id}/>}{id === "none" ? L.none : id}</button>)}
              </div>
            </Section>
            <Slider label={L.margin} value={r.margin} min={0} max={50} def={0} onChange={v => apply(x => ({ ...x, margin: v }), "margin")}/>
            <Slider label={L.corners} value={r.radius} min={0} max={100} def={0} onChange={v => apply(x => ({ ...x, radius: v }), "radius")} hint={L.cornersHint}/>
            {r.bg === null && (r.margin > 0 || r.padRatio || r.radius > 0) && <p className="ie-note">{format === "jpeg" ? L.jpegFlatten : L.transparentPadNote}</p>}
            <div className="ie-readout"><span>{L.result} <b>{px(outW, outH)}</b> px</span></div>
          </>}

          {tab === "export" && <>
            <Section title={L.format}>
              <Seg<M.Format> value={format} label={L.format} onChange={setFormat} options={(["jpeg", "png", "webp"] as M.Format[]).filter(f => writable[f]).map(f => [f, fmtLabel(f)])}/>
              {!writable.webp && <p className="ie-hint">{L.noWebp}</p>}
            </Section>
            {M.lossy(format)
              ? <Slider label={L.quality} value={quality} min={10} max={100} def={85} onChange={setQuality}/>
              : <p className="ie-hint">{L.lossless}</p>}
            <SizeCompare L={L} img={img} fresh={fresh} estimating={estimating} realFormat={fmtLabel(realFormat)} outW={outW} outH={outH}/>
            {format === "jpeg" && r.bg === null && img.alpha && <p className="ie-note">{L.jpegFlatten}</p>}
            {plan?.reduced && <p className="ie-note">{fill(L.limitNote, { size: px(plan.w, plan.h) })}</p>}
            <p className={`ie-meta ${img.gps ? "has-gps" : ""}`}><Icon name={img.gps ? "pin" : "shield"}/><span>{img.gps ? `${L.gpsRemoved} ${L.metaRemoved}` : img.exif ? L.metaRemoved : L.noMeta}</span></p>
            <div className="ie-export-actions">
              <button type="button" className="ie-btn ie-primary" onClick={download}><Icon name="export"/>{L.download}</button>
              <button type="button" className="ie-btn" onClick={copyImage}><Icon name="copy"/>{L.copyImage}</button>
            </div>
            <p className="ie-filename"><span>{L.fileName}</span> <code>{M.outputFilename(img.name, realFormat, fresh?.w ?? outW, fresh?.h ?? outH)}</code></p>
          </>}
        </div>
        <p className="ie-shortcuts ie-desktop-only">{L.shortcuts}</p>
      </div>
      <div className="ie-dlbar">
        <button type="button" className="ie-btn ie-primary ie-download" onClick={download}><Icon name="export"/><span>{L.download}</span><small className={fresh ? "" : "is-pending"}>{fmtLabel(realFormat)} · {fresh ? M.formatBytes(fresh.blob.size) : "…"}</small></button>
      </div>
      {toast && <div className="ie-toast" role="status">{toast}</div>}
      {loading && <div className="ie-busy" role="status"><span className="ie-spinner"/>{L.loading}</div>}
      {error && <p className="ie-error ie-error-float" role="alert">{error} <button type="button" className="ie-link" onClick={() => setError(null)} aria-label="×"><Icon name="close" size={14}/></button></p>}
      {dropOverlay}
    </div>
  </Shell>;
}

// ---- stage: the live preview and the crop box ---------------------------------------------------

function Stage({ img, r, view, ratio, apply, L }: { img: Loaded; r: M.Recipe; view: "original" | "crop" | "output"; ratio: number | null; apply: (fn: (r: M.Recipe) => M.Recipe, key?: string) => void; L: IeLabels }) {
  const stageRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), frameRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [active, setActive] = useState(false);
  const drawn = useRef<{ key: string; img: Loaded | null }>({ key: "", img: null });
  const gesture = useRef<Gesture | null>(null);
  const gid = useRef(0);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") { addEventListener("resize", measure); return () => removeEventListener("resize", measure); }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Redraw on the next frame. While cropping the picture itself doesn't change (the box is DOM), so only orientation and colour count.
  useEffect(() => {
    const key = view === "original" ? `o:${img.name}:${img.size}` : view === "crop" ? `c:${JSON.stringify([img.name, img.size, r.turns, r.flipH, r.flipV, r.straighten, r.adjust])}` : `p:${JSON.stringify([img.name, img.size, r])}`;
    if (drawn.current.key === key && drawn.current.img === img) return;
    const id = requestAnimationFrame(() => {
      const c = canvasRef.current, ctx = c?.getContext("2d");
      if (!c || !ctx) return;
      const opts = { make: makeCanvas, filters: canvasFilters(), scale: img.pw / img.w, outScale: 1 };
      let src: CanvasImageSource, w: number, h: number;
      if (view === "original") { src = img.preview; w = img.pw; h = img.ph; }
      else if (view === "crop") { const s = renderOriented(img.preview, img.w, img.h, r, opts); src = s; w = s.width; h = s.height; }
      else {
        const g = M.outputGeometry(img.w, img.h, r);
        const s = renderOutput(img.preview, img.w, img.h, r, { ...opts, outScale: Math.min(1, 2400 / Math.max(g.pad.W, g.pad.H)) });
        src = s; w = s.width; h = s.height;
      }
      c.width = w; c.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(src, 0, 0);
      drawn.current = { key, img };
      setSize({ w, h });
    });
    return () => cancelAnimationFrame(id);
  }, [img, r, view]);

  // Fit the picture inside the stage (contain), in CSS pixels.
  const pad = box.w < 520 ? 12 : 24;
  const fitK = size.w && box.w ? Math.min((box.w - pad * 2) / size.w, (box.h - pad * 2) / size.h) : 0;
  const disp = { w: Math.max(1, Math.round(size.w * fitK)), h: Math.max(1, Math.round(size.h * fitK)) };
  const o = M.orientedSize(img.w, img.h, r.turns);
  const crop = r.crop ? M.clampRect(r.crop, o.w, o.h) : { x: 0, y: 0, w: o.w, h: o.h };
  const cropping = view === "crop" && size.w > 0;

  const pointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!cropping || (e.pointerType === "mouse" && e.button !== 0)) return;
    const frame = frameRef.current!, rect = frame.getBoundingClientRect();
    const target = e.target as HTMLElement;
    const handle = target.closest<HTMLElement>("[data-handle]")?.dataset.handle as M.Handle | undefined;
    const inBox = Boolean(target.closest(".ie-crop"));
    const k = o.w / rect.width;
    e.preventDefault();
    frame.setPointerCapture?.(e.pointerId);
    gesture.current = { mode: handle ?? (inBox ? "move" : "draw"), start: crop, px: e.clientX, py: e.clientY, ax: (e.clientX - rect.left) * k, ay: (e.clientY - rect.top) * k, k, key: `crop:${++gid.current}`, moved: false };
    setActive(true);
  };
  const pointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g) return;
    const dx = (e.clientX - g.px) * g.k, dy = (e.clientY - g.py) * g.k;
    if (!g.moved && Math.hypot(e.clientX - g.px, e.clientY - g.py) < 3) return;
    g.moved = true;
    const next = g.mode === "move" ? M.moveRect(g.start, dx, dy, o.w, o.h)
      : g.mode === "draw" ? M.drawRect(g.ax, g.ay, g.ax + dx, g.ay + dy, o.w, o.h, ratio)
        : M.resizeRect(g.start, g.mode, dx, dy, o.w, o.h, ratio);
    apply(x => M.withCrop(x, next, img.w, img.h), g.key);
  };
  const pointerUp = () => { gesture.current = null; setActive(false); };
  const nudge = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = Math.max(1, Math.round(o.w / Math.max(1, disp.w))) * (e.shiftKey ? 10 : 1);
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    apply(x => M.withCrop(x, M.moveRect(crop, d[0], d[1], o.w, o.h), img.w, img.h), "crop:keys");
  };
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const cropStyle = { left: pct(crop.x, o.w), top: pct(crop.y, o.h), width: pct(crop.w, o.w), height: pct(crop.h, o.h) };
  // Phones: the stage takes the photo's shape (as oriented, so it doesn't jump while cropping or switching tabs).
  const narrow = typeof matchMedia === "function" && matchMedia("(max-width: 860px)").matches;
  const stageH = narrow && box.w ? Math.round(Math.min(Math.max((box.w - pad * 2) * o.h / o.w + pad * 2, 240), (typeof innerHeight === "number" ? innerHeight : 800) * 0.6)) : undefined;

  return <div className={`ie-stage ${view === "original" ? "is-before" : ""}`} ref={stageRef} style={stageH ? { height: stageH } : undefined}>
    <div className={`ie-frame ${cropping ? "is-cropping" : ""} ${active ? "is-active" : ""}`} ref={frameRef} style={{ width: disp.w, height: disp.h, visibility: size.w ? "visible" : "hidden" }}
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}>
      <div className="ie-clip">
        <canvas ref={canvasRef} className="ie-canvas" aria-label={view === "original" ? L.before : img.name} role="img"/>
        {cropping && <div className="ie-shade" style={cropStyle}/>}
      </div>
      {cropping && <div className="ie-crop" style={cropStyle}
        tabIndex={0} role="group" aria-label={`${L.cropSize} ${px(crop.w, crop.h)} px`} onKeyDown={nudge}>
        <span className="ie-thirds" aria-hidden="true"/>
        {handles.map(h => <span key={h} className={`ie-handle ie-h-${h}`} data-handle={h} aria-hidden="true"/>)}
        <span className="ie-crop-size" aria-hidden="true">{px(crop.w, crop.h)}</span>
      </div>}
    </div>
    {view === "original" && <span className="ie-badge">{L.before}</span>}
  </div>;
}

// ---- panels and small parts -------------------------------------------------------------------

function ResizePanel({ L, r, crop, apply }: { L: IeLabels; r: M.Recipe; crop: M.Rect; apply: (fn: (r: M.Recipe) => M.Recipe, key?: string) => void }) {
  const [mode, setMode] = useState<"px" | "pct">("px");
  const [lock, setLock] = useState(true);
  const cur = r.resize ?? { w: crop.w, h: crop.h };
  const social = M.aspectPresets.some(p => p.id === r.aspect && p.size);
  const set = (size: { w: number; h: number }, key: string) => apply(x => ({ ...x, aspect: social ? "free" : x.aspect, resize: size.w === crop.w && size.h === crop.h ? null : size }), key);
  const pctNow = Math.round(cur.w / crop.w * 100);
  return <>
    <Seg<"px" | "pct"> value={mode} label={L.tabs.resize} onChange={setMode} options={[["px", L.pixels], ["pct", L.percent]]}/>
    {mode === "px" ? <div className="ie-wh">
      <NumberField label={L.width} value={cur.w} onCommit={v => set(M.resizeByWidth(v, crop.w, crop.h, lock, cur.h), "resize-w")}/>
      <button type="button" className={`ie-btn ie-icon-btn ie-lock ${lock ? "is-on" : ""}`} aria-pressed={lock} title={lock ? L.lockRatio : L.unlockRatio} aria-label={L.lockRatio} onClick={() => { setLock(!lock); if (!lock) set(M.resizeByWidth(cur.w, crop.w, crop.h, true, cur.h), "resize-lock"); }}><Icon name={lock ? "lock" : "unlock"}/></button>
      <NumberField label={L.height} value={cur.h} onCommit={v => set(M.resizeByHeight(v, crop.w, crop.h, lock, cur.w), "resize-h")}/>
    </div> : <Slider label={L.percent} value={Math.min(200, Math.max(1, pctNow))} min={1} max={200} def={100} onChange={v => set(M.resizeByPercent(v, crop.w, crop.h), "resize-pct")}/>}
    <div className="ie-chips ie-quick">
      {[25, 50, 75, 100].map(p => <button type="button" key={p} className={pctNow === p && (p !== 100 || !r.resize) ? "active" : ""} onClick={() => set(M.resizeByPercent(p, crop.w, crop.h), "resize-quick")}>{p}%</button>)}
      {[1080, 1920].map(w => <button type="button" key={w} disabled={w === cur.w} onClick={() => set(M.resizeByWidth(w, crop.w, crop.h, true, cur.h), "resize-quick")}>{w} px</button>)}
    </div>
    <div className="ie-readout"><span>{L.result} <b>{px(cur.w, cur.h)}</b> px</span><span className="ie-dim">{L.cropSize} {px(crop.w, crop.h)}</span></div>
    {social && <p className="ie-hint">{L.socialSizeNote}</p>}
    {(cur.w > crop.w || cur.h > crop.h) && <p className="ie-note">{L.upscaleNote}</p>}
  </>;
}

function SizeCompare({ L, img, fresh, estimating, realFormat, outW, outH }: { L: IeLabels; img: Loaded; fresh: EncodeResult | null; estimating: boolean; realFormat: string; outW: number; outH: number }) {
  const out = fresh?.blob.size ?? 0, max = Math.max(img.size, out, 1);
  const delta = fresh ? M.sizeDelta(img.size, out) : "";
  return <div className="ie-compare-sizes" aria-live="polite">
    <div className="ie-size-row">
      <span className="ie-size-label">{L.sizeOriginal}</span>
      <span className="ie-size-meta">{img.format} · {px(img.w, img.h)}</span>
      <b>{M.formatBytes(img.size)}</b>
      <span className="ie-bar"><i style={{ width: `${img.size / max * 100}%` }}/></span>
    </div>
    <div className={`ie-size-row is-out ${estimating ? "is-busy" : ""}`}>
      <span className="ie-size-label">{L.sizeExport}</span>
      <span className="ie-size-meta">{realFormat} · {px(fresh?.w ?? outW, fresh?.h ?? outH)}</span>
      <b>{fresh ? M.formatBytes(out) : estimating ? L.estimating : "–"}{delta && <em className={out <= img.size ? "is-down" : "is-up"}>{delta}</em>}</b>
      <span className="ie-bar"><i style={{ width: `${fresh ? out / max * 100 : 0}%` }}/></span>
    </div>
  </div>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="ie-section"><h4>{title}</h4>{children}</section>;
}

function ToolButton({ icon, label, onClick, disabled, kbd }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean; kbd?: string }) {
  return <button type="button" className="ie-btn ie-icon-btn" onClick={onClick} disabled={disabled} title={kbd ? `${label} (${kbd})` : label} aria-label={label}><Icon name={icon}/><span className="ie-btn-text">{label}</span></button>;
}

function Slider({ label, value, min, max, def, onChange, signed, hint }: { label: string; value: number; min: number; max: number; def: number; onChange: (v: number) => void; signed?: boolean; hint?: string }) {
  const shown = signed ? value - def : value;
  return <div className="ie-slider">
    <label>
      <span className="ie-slider-head"><span>{label}</span><output>{signed && shown > 0 ? "+" : ""}{shown}{signed ? "" : "%"}</output></span>
      <input type="range" min={min} max={max} step={1} value={value} onChange={e => onChange(Number(e.target.value))} onDoubleClick={() => onChange(def)}
        style={{ "--ie-fill": `${(value - min) / (max - min) * 100}%` } as CSSProperties}/>
    </label>
    {hint && <p className="ie-hint">{hint}</p>}
  </div>;
}

/** A number box that lets you type freely and applies valid values as you go. */
function NumberField({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return <label className="ie-num"><span>{label}</span>
    <input type="number" inputMode="numeric" min={1} max={M.MAX_SIDE} value={draft ?? String(value)}
      onChange={e => { setDraft(e.target.value); const v = Number(e.target.value); if (v >= 1 && v <= M.MAX_SIDE) onCommit(v); }}
      onBlur={() => setDraft(null)} onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}/>
    <small>px</small>
  </label>;
}

/** A small rectangle in the preset's proportions. */
function RatioGlyph({ id, ratio }: { id: string; ratio?: number }) {
  const m = /^(\d+):(\d+)$/.exec(id);
  const k = ratio ?? (m ? Number(m[1]) / Number(m[2]) : 1);
  const w = k >= 1 ? 14 : Math.max(5, Math.round(14 * k)), h = k >= 1 ? Math.max(5, Math.round(14 / k)) : 14;
  return <i className="ie-glyph" style={{ width: w, height: h }} aria-hidden="true"/>;
}
