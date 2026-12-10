// One render pipeline for the on-screen preview (main thread, downscaled source) and the export
// (a worker with OffscreenCanvas when available, full resolution). Works with either canvas kind.
import { applyAdjustPixels, cornerRadius, coverScale, filterString, isNeutral, outputGeometry, stripJpegMetadata, type Recipe } from "./model.ts";

export type Surface = HTMLCanvasElement | OffscreenCanvas;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type MakeCanvas = (w: number, h: number) => Surface;

export type RenderOptions = {
  make: MakeCanvas;
  /** ctx.filter really filters (false on Safari: adjustments then run on the pixels). */
  filters: boolean;
  /** Source pixels per full-resolution pixel (preview bitmaps are smaller than the photo). */
  scale: number;
  /** Output pixels per output pixel of the recipe (preview: < 1 for big results; export: 1). */
  outScale: number;
  /** Fill for transparent pixels when the format has no alpha (JPEG) and no background is chosen. */
  matte?: string | null;
  /** Leave the colour adjustments out (the "before" side of the compare slider). */
  skipAdjust?: boolean;
};

const ctx2d = (c: Surface) => c.getContext("2d") as Ctx;

/** Does this canvas kind apply ctx.filter? Tested on pixels: Safari keeps an inert `filter` property. */
export function detectFilters(make: MakeCanvas) {
  try {
    const c = make(1, 1), ctx = ctx2d(c);
    ctx.filter = "brightness(0)";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data[0] < 128;
  } catch { return false; }
}

/** The image turned, flipped and straightened (with colour adjustments), at `scale`. Shown while cropping. */
export function renderOriented(src: CanvasImageSource, srcW: number, srcH: number, r: Recipe, o: RenderOptions) {
  const { oriented } = outputGeometry(srcW, srcH, r);
  const W = Math.max(1, Math.round(oriented.w * o.scale)), H = Math.max(1, Math.round(oriented.h * o.scale));
  const canvas = o.make(W, H), ctx = ctx2d(canvas);
  const adjust = !o.skipAdjust && !isNeutral(r.adjust);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (adjust && o.filters) ctx.filter = filterString(r.adjust);
  ctx.translate(W / 2, H / 2);
  // Rotation outside, flips inside (in the photo's own axes): screen flips are mapped by flipInView().
  ctx.rotate((r.turns * 90 + r.straighten) * Math.PI / 180);
  if (r.straighten) { const s = coverScale(W, H, r.straighten); ctx.scale(s, s); }
  ctx.scale(r.flipH ? -1 : 1, r.flipV ? -1 : 1);
  const sw = srcW * o.scale, sh = srcH * o.scale;
  ctx.drawImage(src, -sw / 2, -sh / 2, sw, sh);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = "none";
  if (adjust && !o.filters) {
    const img = ctx.getImageData(0, 0, W, H);
    applyAdjustPixels(img.data, r.adjust);
    ctx.putImageData(img, 0, 0);
  }
  return canvas;
}

function roundedPath(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draw a region scaled to (dw, dh), halving in steps first when shrinking a lot (sharper than one big jump). */
function drawScaled(ctx: Ctx, src: Surface, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number, make: MakeCanvas) {
  let cur: Surface = src, cx = sx, cy = sy, cw = sw, ch = sh;
  while (cw / 2 >= dw && ch / 2 >= dh && cw > 2 && ch > 2) {
    const nw = Math.max(1, Math.round(cw / 2)), nh = Math.max(1, Math.round(ch / 2));
    const next = make(nw, nh), nctx = ctx2d(next);
    nctx.imageSmoothingQuality = "high";
    nctx.drawImage(cur, cx, cy, cw, ch, 0, 0, nw, nh);
    cur = next; cx = 0; cy = 0; cw = nw; ch = nh;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(cur, cx, cy, cw, ch, dx, dy, dw, dh);
}

/** The finished picture: crop, resize, background, padding and rounded corners. */
export function renderOutput(src: CanvasImageSource, srcW: number, srcH: number, r: Recipe, o: RenderOptions, oriented?: Surface) {
  const g = outputGeometry(srcW, srcH, r);
  const base = oriented ?? renderOriented(src, srcW, srcH, r, o);
  const k = o.outScale;
  const W = Math.max(1, Math.round(g.pad.W * k)), H = Math.max(1, Math.round(g.pad.H * k));
  const canvas = o.make(W, H), ctx = ctx2d(canvas);
  const fill = r.bg ?? o.matte ?? null;
  if (fill) { ctx.fillStyle = fill; ctx.fillRect(0, 0, W, H); }
  const dx = Math.round(g.pad.x * k), dy = Math.round(g.pad.y * k);
  const dw = Math.max(1, Math.round(g.size.w * k)), dh = Math.max(1, Math.round(g.size.h * k));
  const radius = cornerRadius(dw, dh, r.radius);
  ctx.save();
  if (radius > 0) { roundedPath(ctx, dx, dy, dw, dh, radius); ctx.clip(); }
  const s = o.scale;
  drawScaled(ctx, base, g.crop.x * s, g.crop.y * s, g.crop.w * s, g.crop.h * s, dx, dy, dw, dh, o.make);
  ctx.restore();
  return canvas;
}

/** Encode a canvas; `type` is the blob's real type (browsers silently fall back to PNG for formats they can't write). */
export async function encode(canvas: Surface, mime: string, quality: number): Promise<Blob> {
  const blob = "convertToBlob" in canvas ? await canvas.convertToBlob({ type: mime, quality })
    : await new Promise<Blob>((resolve, reject) => (canvas as HTMLCanvasElement).toBlob(b => b ? resolve(b) : reject(new Error("encode failed")), mime, quality));
  if (blob.type !== "image/jpeg") return blob;
  const bytes = new Uint8Array(await blob.arrayBuffer()), clean = stripJpegMetadata(bytes);
  return clean === bytes ? blob : new Blob([clean as BlobPart], { type: "image/jpeg" });
}
