// Browser glue: decode a file into a bitmap, build the preview copy, encode exports (worker when
// possible), detect which formats this browser can write, and make the two sample images.
import { fitLimits, formatMime, MAX_AREA, previewScale, scanJpegMeta, sourceFormat, type Format, type Recipe } from "./model.ts";
import { detectFilters, encode, renderOutput } from "./render.ts";

export const makeCanvas = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

export type Loaded = {
  bitmap: ImageBitmap; // full resolution (or reduced to the canvas limit)
  preview: ImageBitmap; // long side ≤ 2048, for the live view
  w: number; h: number; pw: number; ph: number;
  name: string; size: number; format: string;
  exif: boolean; gps: boolean; reduced: boolean; alpha: boolean;
};

export class DecodeError extends Error {
  kind: "heic" | "decode" | "type";
  constructor(kind: "heic" | "decode" | "type") { super(kind); this.kind = kind; }
}

const isSvg = (blob: Blob, name: string) => /svg/i.test(blob.type) || /\.svg$/i.test(name);
const isHeic = (blob: Blob, name: string) => /hei[cf]/i.test(blob.type) || /\.hei[cf]$/i.test(name);

function imgElement(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("decode"));
    img.src = url;
  });
}

/** Decode with EXIF orientation applied; SVG and anything createImageBitmap refuses go through <img>. */
async function decode(blob: Blob, name: string): Promise<ImageBitmap> {
  if (!isSvg(blob, name)) {
    try { return await createImageBitmap(blob, { imageOrientation: "from-image" }); } catch { /* try <img> */ }
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = await imgElement(url);
    let w = img.naturalWidth, h = img.naturalHeight;
    if (isSvg(blob, name)) {
      // Vector art: rasterise sharply, at least 2000 px on the long side.
      if (!w || !h) { w = 1024; h = 1024; }
      const k = Math.max(1, 2000 / Math.max(w, h));
      w = Math.round(w * k); h = Math.round(h * k);
      const c = makeCanvas(w, h);
      c.getContext("2d")!.drawImage(img, 0, 0, w, h);
      return await createImageBitmap(c);
    }
    if (!w || !h) throw new Error("decode");
    return await createImageBitmap(img);
  } catch {
    throw new DecodeError(isHeic(blob, name) ? "heic" : "decode");
  } finally { URL.revokeObjectURL(url); }
}

async function scaledBitmap(src: ImageBitmap, w: number, h: number) {
  const c = makeCanvas(w, h), ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  // Halve in steps for a clean preview of very large photos.
  let cur: CanvasImageSource = src, cw = src.width, ch = src.height;
  while (cw / 2 >= w && ch / 2 >= h) {
    const nw = Math.round(cw / 2), nh = Math.round(ch / 2), n = makeCanvas(nw, nh), nctx = n.getContext("2d")!;
    nctx.imageSmoothingQuality = "high";
    nctx.drawImage(cur, 0, 0, nw, nh);
    cur = n; cw = nw; ch = nh;
  }
  ctx.drawImage(cur, 0, 0, w, h);
  return createImageBitmap(c);
}

function hasAlpha(bitmap: ImageBitmap) {
  const w = Math.min(256, bitmap.width), h = Math.min(256, bitmap.height);
  const c = makeCanvas(w, h), ctx = c.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D;
  ctx.drawImage(bitmap, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}

export async function loadImage(blob: Blob, name: string): Promise<Loaded> {
  if (blob.type && !blob.type.startsWith("image/") && !/\.(png|jpe?g|webp|gif|svg|avif|heic|heif|bmp|ico)$/i.test(name)) throw new DecodeError("type");
  let bitmap = await decode(blob, name);
  let reduced = false;
  const fit = fitLimits(bitmap.width, bitmap.height, MAX_AREA);
  if (fit.scaled) { const b = await scaledBitmap(bitmap, fit.w, fit.h); bitmap.close(); bitmap = b; reduced = true; }
  const w = bitmap.width, h = bitmap.height, s = previewScale(w, h);
  const preview = s < 1 ? await scaledBitmap(bitmap, Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))) : bitmap;
  const head = /jpe?g/i.test(blob.type) || /\.jpe?g$/i.test(name) ? scanJpegMeta(new Uint8Array(await blob.slice(0, 256 * 1024).arrayBuffer())) : { exif: false, gps: false };
  return { bitmap, preview, w, h, pw: preview.width, ph: preview.height, name, size: blob.size, format: sourceFormat(blob.type, name), exif: head.exif, gps: head.gps, reduced, alpha: hasAlpha(preview) };
}

// ---- encoding ---------------------------------------------------------------------------------

let canWrite: Promise<Record<Format, boolean>> | null = null;
/** Which formats canvas can really encode here (an unsupported type silently comes back as PNG). */
export function writableFormats() {
  canWrite ??= (async () => {
    const c = makeCanvas(2, 2);
    c.getContext("2d")!.fillRect(0, 0, 1, 1);
    const out = { png: true, jpeg: true, webp: false, avif: false } as Record<Format, boolean>;
    for (const f of ["webp", "avif"] as Format[]) {
      try { out[f] = (await encode(c, formatMime[f], 0.8)).type === formatMime[f]; } catch { out[f] = false; }
    }
    return out;
  })();
  return canWrite;
}

let mainFilters: boolean | null = null;
export const canvasFilters = () => (mainFilters ??= detectFilters(makeCanvas));

export type EncodeResult = { blob: Blob; w: number; h: number };
type Job = { recipe: Recipe; format: Format; quality: number; matte: string | null };

/** Encodes the full-resolution result; one worker per editor, falling back to the main thread. */
export class Encoder {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, { resolve: (r: EncodeResult) => void; reject: (e: Error) => void }>();
  private sourceId = 0;
  private loaded: Loaded | null = null;

  constructor() {
    try {
      if (typeof OffscreenCanvas !== "undefined" && typeof Worker !== "undefined" && "convertToBlob" in OffscreenCanvas.prototype) {
        this.worker = new Worker(new URL("./encode.worker.ts", import.meta.url), { type: "module" });
        this.worker.onmessage = e => {
          const m = e.data, p = this.pending.get(m.seq);
          if (!p) return;
          this.pending.delete(m.seq);
          if (m.type === "done") p.resolve({ blob: m.blob, w: m.w, h: m.h }); else p.reject(new Error(m.message));
        };
        this.worker.onerror = () => { this.worker?.terminate(); this.worker = null; for (const p of this.pending.values()) p.reject(new Error("worker")); this.pending.clear(); if (this.loaded) this.setSource(this.loaded); };
      }
    } catch { this.worker = null; }
  }

  async setSource(loaded: Loaded) {
    this.loaded = loaded;
    this.sourceId++;
    if (this.worker) {
      const copy = await createImageBitmap(loaded.bitmap);
      this.worker.postMessage({ type: "source", id: this.sourceId, bitmap: copy, w: loaded.w, h: loaded.h }, [copy]);
    }
  }

  encode(job: Job, outScale: number): Promise<EncodeResult> {
    const loaded = this.loaded;
    if (!loaded) return Promise.reject(new Error("no image"));
    const mime = formatMime[job.format];
    if (this.worker) {
      const seq = ++this.seq;
      return new Promise((resolve, reject) => {
        this.pending.set(seq, { resolve, reject });
        this.worker!.postMessage({ type: "encode", seq, id: this.sourceId, recipe: job.recipe, mime, quality: job.quality, matte: job.matte, outScale });
      });
    }
    const canvas = renderOutput(loaded.bitmap, loaded.w, loaded.h, job.recipe, { make: makeCanvas, filters: canvasFilters(), scale: 1, outScale, matte: job.matte });
    return encode(canvas, mime, job.quality).then(blob => ({ blob, w: canvas.width, h: canvas.height }));
  }

  dispose() { this.worker?.terminate(); this.worker = null; this.pending.clear(); }
}

/** Copy as PNG (the one image type every clipboard accepts). */
export async function copyPng(png: Promise<Blob>) {
  const Item = (window as unknown as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem;
  if (!Item || !navigator.clipboard?.write) throw new Error("clipboard");
  await navigator.clipboard.write([new Item({ "image/png": png })]);
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.rel = "noopener";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ---- samples ----------------------------------------------------------------------------------

/** A warm landscape photo-like scene (JPEG) to try cropping and export on. Drawn here, nothing downloaded. */
export function sampleLandscape(): Promise<Blob> {
  const W = 2400, H = 1600, c = makeCanvas(W, H), ctx = c.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.7);
  sky.addColorStop(0, "#2b3a67"); sky.addColorStop(0.45, "#c0607a"); sky.addColorStop(0.8, "#f6a35c"); sky.addColorStop(1, "#ffd59a");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const sun = ctx.createRadialGradient(W * 0.62, H * 0.58, 10, W * 0.62, H * 0.58, 420);
  sun.addColorStop(0, "rgba(255,244,214,1)"); sun.addColorStop(0.18, "rgba(255,226,160,.95)"); sun.addColorStop(1, "rgba(255,200,120,0)");
  ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
  const ridge = (base: number, amp: number, color: string, seed: number) => {
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) {
      const y = base + Math.sin(x / 310 + seed) * amp + Math.sin(x / 97 + seed * 2.3) * amp * 0.28 + Math.sin(x / 33 + seed * 5) * amp * 0.06;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  ridge(H * 0.62, 70, "#8f5a7a", 1.2);
  ridge(H * 0.7, 60, "#5e3f66", 2.8);
  ridge(H * 0.79, 46, "#3a2c4f", 4.1);
  const lake = ctx.createLinearGradient(0, H * 0.84, 0, H);
  lake.addColorStop(0, "#f2b27a"); lake.addColorStop(1, "#2a2140");
  ctx.fillStyle = lake; ctx.fillRect(0, H * 0.86, W, H * 0.14);
  ctx.fillStyle = "rgba(255,236,200,.55)";
  for (let i = 0; i < 18; i++) ctx.fillRect(W * 0.62 - 140 + Math.sin(i * 1.7) * 40, H * 0.875 + i * 11, 280 - i * 12, 3);
  ctx.fillStyle = "#1f1a30";
  for (let i = 0; i < 9; i++) { const x = 160 + i * 70 + (i % 3) * 18, h = 150 + (i % 4) * 40; ctx.beginPath(); ctx.moveTo(x, H * 0.86 - h); ctx.lineTo(x - 34, H * 0.86); ctx.lineTo(x + 34, H * 0.86); ctx.closePath(); ctx.fill(); }
  return encode(c, "image/jpeg", 0.92);
}

/** A transparent logo (PNG): try a background colour, padding to a square and rounded corners. */
export function sampleLogo(): Promise<Blob> {
  const W = 1200, H = 800, c = makeCanvas(W, H), ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(220, 160, 640, 640);
  g.addColorStop(0, "#ff7a59"); g.addColorStop(1, "#c2367a");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(400, 400, 230, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); ctx.moveTo(330, 290); ctx.lineTo(520, 400); ctx.lineTo(330, 510); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#1d1b2e";
  ctx.font = "700 150px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText("Play", 680, 360);
  ctx.font = "500 64px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.fillStyle = "#c2367a";
  ctx.fillText("studio", 686, 470);
  return encode(c, "image/png", 1);
}

export { fitLimits };
