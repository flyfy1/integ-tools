// Pure maths for the image editor: crop boxes, aspect presets, padding, resize, size readouts,
// file names, colour adjustments and a JPEG metadata scan. No DOM here, so node --test and the
// page generator can import it. All sizes are in pixels of the full-resolution image.

export type Rect = { x: number; y: number; w: number; h: number };
export type Turns = 0 | 1 | 2 | 3;
export type Handle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";
export type Format = "png" | "jpeg" | "webp" | "avif";
export type Adjust = { brightness: number; contrast: number; saturation: number; grayscale: boolean };

/** Everything the user changed, as one serialisable value: undo/redo is a stack of these. */
export type Recipe = {
  turns: Turns; // quarter turns clockwise
  flipH: boolean;
  flipV: boolean;
  straighten: number; // degrees, -45..45; the image is scaled up so no empty corners show
  crop: Rect | null; // in the oriented image (after turns/flips); null = whole image
  aspect: string; // id of the crop preset (keeps the box locked while dragging)
  resize: { w: number; h: number } | null; // size of the cropped image; null = unchanged
  bg: string | null; // "#rrggbb" fill behind the image, or null for transparent
  padRatio: number | null; // extend the canvas to this width/height ratio
  margin: number; // padding around the image, % of its shorter side
  radius: number; // rounded corners, % (100 = a circle on a square image)
  adjust: Adjust;
};

export const neutralAdjust: Adjust = { brightness: 100, contrast: 100, saturation: 100, grayscale: false };
export const initialRecipe: Recipe = { turns: 0, flipH: false, flipV: false, straighten: 0, crop: null, aspect: "free", resize: null, bg: null, padRatio: null, margin: 0, radius: 0, adjust: neutralAdjust };

export const MIN_CROP = 8;
/** iOS Safari refuses canvases above ~16.7 megapixels; stay below on every browser. */
export const MAX_AREA = 16_777_216;
export const MAX_SIDE = 16_384;

const round = Math.round;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Size of the image after quarter turns. */
export function orientedSize(w: number, h: number, turns: Turns) {
  return turns % 2 ? { w: h, h: w } : { w, h };
}

// ---- aspect presets -------------------------------------------------------------------------

export type AspectPreset = { id: string; ratio: number | null; label: string; size?: { w: number; h: number }; social?: boolean };
/** ratio null = free; "original" resolves against the image. Social presets also set an exact output size (Canva-style). */
export const aspectPresets: AspectPreset[] = [
  { id: "free", ratio: null, label: "Free" },
  { id: "original", ratio: null, label: "Original" },
  { id: "1:1", ratio: 1, label: "1:1" },
  { id: "4:5", ratio: 4 / 5, label: "4:5" },
  { id: "5:4", ratio: 5 / 4, label: "5:4" },
  { id: "3:4", ratio: 3 / 4, label: "3:4" },
  { id: "4:3", ratio: 4 / 3, label: "4:3" },
  { id: "2:3", ratio: 2 / 3, label: "2:3" },
  { id: "3:2", ratio: 3 / 2, label: "3:2" },
  { id: "16:9", ratio: 16 / 9, label: "16:9" },
  { id: "9:16", ratio: 9 / 16, label: "9:16" },
  { id: "ig-square", ratio: 1, label: "1080×1080", size: { w: 1080, h: 1080 }, social: true },
  { id: "ig-portrait", ratio: 1080 / 1350, label: "1080×1350", size: { w: 1080, h: 1350 }, social: true },
  { id: "story", ratio: 1080 / 1920, label: "1080×1920", size: { w: 1080, h: 1920 }, social: true },
  { id: "link", ratio: 1200 / 630, label: "1200×630", size: { w: 1200, h: 630 }, social: true },
  { id: "header", ratio: 1500 / 500, label: "1500×500", size: { w: 1500, h: 500 }, social: true },
];

export function presetRatio(id: string, imageW: number, imageH: number): number | null {
  if (id === "original") return imageW / imageH;
  return aspectPresets.find(p => p.id === id)?.ratio ?? null;
}

/** The largest centred box of the given ratio inside a w×h image. */
export function centeredCrop(w: number, h: number, ratio: number | null): Rect {
  if (!ratio) return { x: 0, y: 0, w, h };
  let cw = w, ch = w / ratio;
  if (ch > h) { ch = h; cw = h * ratio; }
  cw = Math.max(1, round(cw)); ch = Math.max(1, round(ch));
  return { x: round((w - cw) / 2), y: round((h - ch) / 2), w: cw, h: ch };
}

/** Re-fit an existing box to a new ratio, keeping its centre and as much of its area as fits. */
export function fitCropToRatio(rect: Rect, w: number, h: number, ratio: number | null): Rect {
  if (!ratio) return clampRect(rect, w, h);
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const area = rect.w * rect.h;
  let cw = Math.sqrt(area * ratio), ch = cw / ratio;
  const s = Math.min(1, w / cw, h / ch);
  cw *= s; ch *= s;
  cw = Math.max(1, round(cw)); ch = Math.max(1, round(ch));
  return { x: round(clamp(cx - cw / 2, 0, w - cw)), y: round(clamp(cy - ch / 2, 0, h - ch)), w: cw, h: ch };
}

/** Keep a box inside the image, at least MIN_CROP (or the image) in size, with whole pixels. */
export function clampRect(r: Rect, w: number, h: number, min = MIN_CROP): Rect {
  const cw = clamp(round(r.w), Math.min(min, w), w), ch = clamp(round(r.h), Math.min(min, h), h);
  return { x: clamp(round(r.x), 0, w - cw), y: clamp(round(r.y), 0, h - ch), w: cw, h: ch };
}

export function moveRect(r: Rect, dx: number, dy: number, w: number, h: number): Rect {
  return { ...r, x: round(clamp(r.x + dx, 0, w - r.w)), y: round(clamp(r.y + dy, 0, h - r.h)) };
}

/**
 * Drag one of the eight handles by (dx, dy) from the box at the start of the gesture. The opposite
 * corner or edge stays put; with a ratio, edge drags grow the other side around its centre.
 */
export function resizeRect(start: Rect, handle: Handle, dx: number, dy: number, W: number, H: number, ratio: number | null, min = MIN_CROP): Rect {
  const sx = handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0;
  const sy = handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0;
  const left = start.x, right = start.x + start.w, top = start.y, bottom = start.y + start.h;
  const ax = sx > 0 ? left : right, ay = sy > 0 ? top : bottom; // the anchor that stays put
  const cx = start.x + start.w / 2, cy = start.y + start.h / 2;
  const maxW = sx > 0 ? W - left : sx < 0 ? right : 2 * Math.min(cx, W - cx) || W;
  const maxH = sy > 0 ? H - top : sy < 0 ? bottom : 2 * Math.min(cy, H - cy) || H;
  let w = sx ? start.w + sx * dx : start.w;
  let h = sy ? start.h + sy * dy : start.h;
  if (ratio) {
    if (sx && sy) { if (w / ratio > h) h = w / ratio; else w = h * ratio; }
    else if (sx) h = w / ratio;
    else w = h * ratio;
    // Edge drags: the cross axis is centred, so it may use the whole image rather than 2× the distance to the nearer edge.
    const limW = sx ? maxW : W, limH = sy ? maxH : H;
    if (w > limW) { w = limW; h = w / ratio; }
    if (h > limH) { h = limH; w = h * ratio; }
    if (Math.min(w, h) < min) { const g = min / Math.min(w, h); w = Math.min(w * g, limW); h = Math.min(h * g, limH); }
  } else {
    w = clamp(w, Math.min(min, maxW), maxW);
    h = clamp(h, Math.min(min, maxH), maxH);
  }
  let x = sx > 0 ? ax : sx < 0 ? ax - w : cx - w / 2;
  let y = sy > 0 ? ay : sy < 0 ? ay - h : cy - h / 2;
  x = clamp(x, 0, W - w); y = clamp(y, 0, H - h);
  return { x: round(x), y: round(y), w: Math.max(1, round(w)), h: Math.max(1, round(h)) };
}

/** Pinch: scale the box around its centre (factor > 1 grows it), keeping its ratio and staying inside the image. */
export function scaleRect(r: Rect, factor: number, W: number, H: number, min = MIN_CROP): Rect {
  let w = r.w * factor, h = r.h * factor;
  if (Math.min(w, h) < min) { const g = min / Math.min(w, h); w *= g; h *= g; }
  const s = Math.min(1, W / w, H / h); w *= s; h *= s;
  w = Math.max(1, round(w)); h = Math.max(1, round(h));
  const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  return { x: round(clamp(cx - w / 2, 0, W - w)), y: round(clamp(cy - h / 2, 0, H - h)), w, h };
}

/** Where a crop box lands when the image (currently W×H) turns a quarter clockwise. */
export function rotateRectCW(r: Rect, W: number, H: number): Rect {
  void W;
  return { x: H - r.y - r.h, y: r.x, w: r.h, h: r.w };
}
export function rotateRectCCW(r: Rect, W: number, H: number): Rect {
  void H;
  return { x: r.y, y: W - r.x - r.w, w: r.h, h: r.w };
}
export function flipRectH(r: Rect, W: number): Rect { return { ...r, x: W - r.x - r.w }; }
export function flipRectV(r: Rect, H: number): Rect { return { ...r, y: H - r.y - r.h }; }

/**
 * Turn the picture a quarter (dir 1 = clockwise); the crop box turns with it and the resize swaps sides.
 * A social size stays the target (the box is re-fitted to it), since the post size doesn't turn with the photo.
 */
export function rotateRecipe(r: Recipe, dir: 1 | -1, srcW: number, srcH: number): Recipe {
  const o = orientedSize(srcW, srcH, r.turns);
  const crop = r.crop && (dir > 0 ? rotateRectCW(r.crop, o.w, o.h) : rotateRectCCW(r.crop, o.w, o.h));
  const turns = ((r.turns + dir + 4) % 4) as Turns;
  const social = aspectPresets.find(p => p.id === r.aspect && p.size);
  if (social?.size) {
    const n = orientedSize(srcW, srcH, turns);
    return { ...r, turns, crop: fitCropToRatio(crop ?? { x: 0, y: 0, w: n.w, h: n.h }, n.w, n.h, social.ratio), resize: { ...social.size } };
  }
  const flipAspect = (id: string) => { const m = /^(\d+):(\d+)$/.exec(id); return m ? `${m[2]}:${m[1]}` : id; };
  const aspect = flipAspect(r.aspect);
  return { ...r, turns, crop, aspect: aspectPresets.some(p => p.id === aspect) ? aspect : "free", resize: r.resize && { w: r.resize.h, h: r.resize.w } };
}

/**
 * Set a new crop box. A resize the user chose keeps its scale (50% stays 50% of the new box) so the
 * output never stretches; a social preset keeps its exact size.
 */
export function withCrop(r: Recipe, crop: Rect | null, srcW: number, srcH: number): Recipe {
  if (!r.resize || aspectPresets.some(p => p.id === r.aspect && p.size)) return { ...r, crop };
  const o = orientedSize(srcW, srcH, r.turns);
  const old = r.crop ?? { x: 0, y: 0, w: o.w, h: o.h }, next = crop ?? { x: 0, y: 0, w: o.w, h: o.h };
  const k = r.resize.w / old.w;
  const resize = { w: clamp(round(next.w * k) || 1, 1, MAX_SIDE), h: clamp(round(next.h * k) || 1, 1, MAX_SIDE) };
  return { ...r, crop, resize: resize.w === next.w && resize.h === next.h ? null : resize };
}

/** Choose an aspect preset: the box is re-fitted around its centre; social presets also set the exact output size. */
export function setAspect(r: Recipe, id: string, srcW: number, srcH: number): Recipe {
  const o = orientedSize(srcW, srcH, r.turns);
  const preset = aspectPresets.find(p => p.id === id);
  const wasSocial = aspectPresets.some(p => p.id === r.aspect && p.size);
  const current = r.crop ?? { x: 0, y: 0, w: o.w, h: o.h };
  const crop = id === "free" || (id === "original" && !r.crop) ? r.crop : fitCropToRatio(current, o.w, o.h, presetRatio(id, o.w, o.h));
  if (preset?.size) return { ...r, aspect: id, crop, resize: { ...preset.size } };
  return withCrop({ ...r, aspect: id, resize: wasSocial ? null : r.resize }, crop, srcW, srcH);
}

/** A new box drawn from point a to point b (image px), grown to the ratio if one is locked. */
export function drawRect(ax: number, ay: number, bx: number, by: number, W: number, H: number, ratio: number | null, min = MIN_CROP): Rect {
  ax = clamp(ax, 0, W); ay = clamp(ay, 0, H);
  const sx = bx >= ax ? 1 : -1, sy = by >= ay ? 1 : -1;
  let w = Math.abs(bx - ax), h = Math.abs(by - ay);
  const maxW = sx > 0 ? W - ax : ax, maxH = sy > 0 ? H - ay : ay;
  if (ratio) {
    if (w / ratio > h) h = w / ratio; else w = h * ratio;
    if (w > maxW) { w = maxW; h = w / ratio; }
    if (h > maxH) { h = maxH; w = h * ratio; }
  } else { w = Math.min(w, maxW); h = Math.min(h, maxH); }
  w = Math.max(w, Math.min(min, W)); h = Math.max(h, Math.min(min, H));
  const x = clamp(sx > 0 ? ax : ax - w, 0, W - w), y = clamp(sy > 0 ? ay : ay - h, 0, H - h);
  return { x: round(x), y: round(y), w: round(w), h: round(h) };
}

/**
 * Mirror what is on screen. The renderer rotates outside and flips inside, so a screen flip is the
 * photo's other axis after an odd number of turns, and it mirrors the straighten angle and the crop.
 */
export function flipInView(r: Recipe, axis: "h" | "v", srcW: number, srcH: number): Recipe {
  const o = orientedSize(srcW, srcH, r.turns);
  const photoAxisH = (axis === "h") === (r.turns % 2 === 0);
  const crop = r.crop && (axis === "h" ? flipRectH(r.crop, o.w) : flipRectV(r.crop, o.h));
  return { ...r, flipH: photoAxisH ? !r.flipH : r.flipH, flipV: photoAxisH ? r.flipV : !r.flipV, straighten: r.straighten ? -r.straighten : 0, crop };
}

/** How much a w×h frame must be scaled so the image rotated by `deg` still covers it (no empty corners). */
export function coverScale(w: number, h: number, deg: number) {
  const a = Math.abs(deg) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return Math.max((w * c + h * s) / w, (w * s + h * c) / h);
}

// ---- resize ---------------------------------------------------------------------------------

/** Width changed: the matching height (aspect lock) or the old height. */
export function resizeByWidth(w: number, srcW: number, srcH: number, lock: boolean, oldH: number) {
  const width = clamp(round(w) || 1, 1, MAX_SIDE);
  return { w: width, h: lock ? clamp(round(width * srcH / srcW) || 1, 1, MAX_SIDE) : oldH };
}
export function resizeByHeight(h: number, srcW: number, srcH: number, lock: boolean, oldW: number) {
  const height = clamp(round(h) || 1, 1, MAX_SIDE);
  return { w: lock ? clamp(round(height * srcW / srcH) || 1, 1, MAX_SIDE) : oldW, h: height };
}
export function resizeByPercent(pct: number, srcW: number, srcH: number) {
  const f = Math.max(0, pct) / 100;
  return { w: clamp(round(srcW * f) || 1, 1, MAX_SIDE), h: clamp(round(srcH * f) || 1, 1, MAX_SIDE) };
}

/** Scale (w, h) down, keeping the ratio, so it fits the canvas limits of every browser. */
export function fitLimits(w: number, h: number, maxArea = MAX_AREA, maxSide = MAX_SIDE) {
  const s = Math.min(1, maxSide / w, maxSide / h, Math.sqrt(maxArea / (w * h)));
  return s < 1 ? { w: Math.max(1, Math.floor(w * s)), h: Math.max(1, Math.floor(h * s)), scaled: true } : { w, h, scaled: false };
}

/** Preview scale for a big photo: the long side at most `maxSide` px. */
export function previewScale(w: number, h: number, maxSide = 2048) {
  return Math.min(1, maxSide / Math.max(w, h));
}

// ---- background / padding -------------------------------------------------------------------

/** Final canvas for an image of w×h with margin (% of the shorter side) and an optional target ratio. */
export function padLayout(w: number, h: number, ratio: number | null, marginPct: number) {
  const m = round(Math.min(w, h) * Math.max(0, marginPct) / 100);
  let W = w + 2 * m, H = h + 2 * m;
  if (ratio) { if (W / H < ratio) W = round(H * ratio); else H = round(W / ratio); }
  return { W, H, x: round((W - w) / 2), y: round((H - h) / 2) };
}

/** Corner radius in px for a radius setting in % (100 = half the shorter side, i.e. a circle on a square). */
export function cornerRadius(w: number, h: number, pct: number) {
  return Math.min(w, h) / 2 * clamp(pct, 0, 100) / 100;
}

/** The whole edit pipeline's geometry: oriented size, crop, scaled size and the padded canvas. */
export function outputGeometry(srcW: number, srcH: number, r: Recipe) {
  const o = orientedSize(srcW, srcH, r.turns);
  const crop = r.crop ? clampRect(r.crop, o.w, o.h) : { x: 0, y: 0, w: o.w, h: o.h };
  const size = r.resize ?? { w: crop.w, h: crop.h };
  const pad = padLayout(size.w, size.h, r.padRatio, r.margin);
  return { oriented: o, crop, size, pad };
}

/** Export plan: the output size the recipe asks for, reduced (with outScale < 1) when it exceeds the canvas limits. */
export function exportPlan(srcW: number, srcH: number, r: Recipe) {
  const { pad } = outputGeometry(srcW, srcH, r);
  const fit = fitLimits(pad.W, pad.H);
  return { w: fit.w, h: fit.h, outScale: fit.scaled ? Math.min(fit.w / pad.W, fit.h / pad.H) : 1, reduced: fit.scaled };
}

export function hexToRgb(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: n >> 16, g: (n >> 8) & 255, b: n & 255 };
}
export function normalizeHex(input: string): string | null {
  let v = input.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(v)) v = v.split("").map(c => c + c).join("");
  return /^[0-9a-f]{6}$/i.test(v) ? `#${v.toLowerCase()}` : null;
}

// ---- adjustments ----------------------------------------------------------------------------

export const isNeutral = (a: Adjust) => a.brightness === 100 && a.contrast === 100 && a.saturation === 100 && !a.grayscale;

/** The CSS / canvas filter for an adjustment ("none" when nothing changes). */
export function filterString(a: Adjust) {
  if (isNeutral(a)) return "none";
  return `brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturation}%)${a.grayscale ? " grayscale(1)" : ""}`;
}

/** Same result as filterString, on raw RGBA pixels, for browsers without canvas filters (Safari). */
export function applyAdjustPixels(data: Uint8ClampedArray, a: Adjust) {
  if (isNeutral(a)) return data;
  const b = a.brightness / 100, k = a.contrast / 100, s = a.saturation / 100;
  // Filter Effects saturate() matrix, then grayscale(1) uses the same luminance weights.
  const m = [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s];
  for (let i = 0; i < data.length; i += 4) {
    let r = data[i] * b, g = data[i + 1] * b, bl = data[i + 2] * b;
    r = clamp(r, 0, 255); g = clamp(g, 0, 255); bl = clamp(bl, 0, 255);
    r = clamp((r - 127.5) * k + 127.5, 0, 255); g = clamp((g - 127.5) * k + 127.5, 0, 255); bl = clamp((bl - 127.5) * k + 127.5, 0, 255);
    let nr = m[0] * r + m[1] * g + m[2] * bl, ng = m[3] * r + m[4] * g + m[5] * bl, nb = m[6] * r + m[7] * g + m[8] * bl;
    if (a.grayscale) { const y = 0.2126 * nr + 0.7152 * ng + 0.0722 * nb; nr = ng = nb = y; }
    data[i] = nr; data[i + 1] = ng; data[i + 2] = nb;
  }
  return data;
}

// ---- export ---------------------------------------------------------------------------------

export const formatMime: Record<Format, string> = { png: "image/png", jpeg: "image/jpeg", webp: "image/webp", avif: "image/avif" };
export const formatExt: Record<Format, string> = { png: "png", jpeg: "jpg", webp: "webp", avif: "avif" };
/** The format a blob really is (canvas silently falls back to PNG for types it can't write). */
export const formatOfMime = (mime: string): Format => (Object.keys(formatMime) as Format[]).find(f => formatMime[f] === mime) ?? "png";
/** A sensible export format for the opened file: keep JPEG/WebP/PNG; transparent images stay PNG, the rest JPEG. */
export function defaultFormat(source: string, alpha: boolean, canWebp: boolean): Format {
  if (source === "JPEG") return "jpeg";
  if (source === "WebP" && canWebp) return "webp";
  if (source === "PNG" || alpha) return "png";
  return "jpeg";
}
export const lossy = (f: Format) => f !== "png";
export const keepsAlpha = (f: Format) => f !== "jpeg";

/** "photo.HEIC" → "photo-1080x1080.jpg"; unsafe characters dropped, never empty. */
export function outputFilename(original: string, format: Format, w: number, h: number) {
  const base = original.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "").replace(/\s+/g, " ").trim().replace(/-\d+x\d+$/, "").slice(0, 80) || "image";
  return `${base}-${w}x${h}.${formatExt[format]}`;
}

/** 1536 → "1.5 KB", 1234567 → "1.2 MB" (1024-based, one decimal under 10). */
export function formatBytes(n: number) {
  if (!Number.isFinite(n) || n < 0) return "–";
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB"];
  let v = n / 1024, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}

/** Signed change from the original size: "−82%", "+12%", "±0%". */
export function sizeDelta(original: number, output: number) {
  if (!original) return "";
  const pct = Math.round((output - original) / original * 100);
  return pct === 0 ? "±0%" : pct < 0 ? `−${-pct}%` : `+${pct}%`;
}

/** Guess the format of the opened file from its type or name, for the "convert from" readout. */
export function sourceFormat(type: string, name: string) {
  const t = type.toLowerCase(), ext = /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? "";
  if (t.includes("heic") || t.includes("heif") || ext === "heic" || ext === "heif") return "HEIC";
  if (t.includes("svg") || ext === "svg") return "SVG";
  if (t.includes("png") || ext === "png") return "PNG";
  if (t.includes("jpeg") || t.includes("jpg") || ext === "jpg" || ext === "jpeg") return "JPEG";
  if (t.includes("webp") || ext === "webp") return "WebP";
  if (t.includes("gif") || ext === "gif") return "GIF";
  if (t.includes("avif") || ext === "avif") return "AVIF";
  if (t.includes("bmp") || ext === "bmp") return "BMP";
  return (ext || t.split("/")[1] || "?").toUpperCase();
}

/**
 * Remove APP1 (EXIF / XMP) and APP13 (Photoshop / IPTC) segments from a JPEG. Canvas encoders add
 * none of the photo's metadata, but Safari writes its own small EXIF block; this keeps every export clean.
 * JFIF (APP0), ICC colour profiles (APP2) and Adobe colour info (APP14) stay.
 */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  const keep: Uint8Array[] = [bytes.subarray(0, 2)];
  let p = 2, dropped = false;
  while (p + 4 <= bytes.length && bytes[p] === 0xff) {
    const marker = bytes[p + 1];
    if (marker === 0xda || marker === 0xd9) break; // image data follows: copy the rest as is
    const end = p + 2 + ((bytes[p + 2] << 8) | bytes[p + 3]);
    if (marker === 0xe1 || marker === 0xed) dropped = true; else keep.push(bytes.subarray(p, end));
    p = end;
  }
  if (!dropped) return bytes;
  keep.push(bytes.subarray(p));
  const out = new Uint8Array(keep.reduce((n, k) => n + k.length, 0));
  let o = 0;
  for (const k of keep) { out.set(k, o); o += k.length; }
  return out;
}

/**
 * What a JPEG carries that export will drop: any EXIF block, and whether it has GPS position.
 * Reads the APP1 "Exif" segment and IFD0's GPS pointer (tag 0x8825).
 */
export function scanJpegMeta(bytes: Uint8Array): { exif: boolean; gps: boolean; orientation: number } {
  const none = { exif: false, gps: false, orientation: 1 };
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return none;
  let p = 2;
  while (p + 4 <= bytes.length && bytes[p] === 0xff) {
    const marker = bytes[p + 1], len = (bytes[p + 2] << 8) | bytes[p + 3];
    if (marker === 0xda || marker === 0xd9) break; // start of scan: no more metadata
    if (marker === 0xe1 && bytes[p + 4] === 0x45 && bytes[p + 5] === 0x78 && bytes[p + 6] === 0x69 && bytes[p + 7] === 0x66) {
      const t = p + 10, le = bytes[t] === 0x49;
      const u16 = (o: number) => le ? bytes[t + o] | (bytes[t + o + 1] << 8) : (bytes[t + o] << 8) | bytes[t + o + 1];
      const u32 = (o: number) => le ? (u16(o) | (u16(o + 2) << 16)) >>> 0 : ((u16(o) << 16) | u16(o + 2)) >>> 0;
      let gps = false, orientation = 1;
      const ifd = u32(4);
      if (t + ifd + 2 <= bytes.length) {
        const count = u16(ifd);
        for (let i = 0; i < count; i++) {
          const e = ifd + 2 + i * 12;
          if (t + e + 12 > bytes.length) break;
          const tag = u16(e);
          if (tag === 0x8825) gps = u32(e + 8) > 0;
          if (tag === 0x0112) orientation = u16(e + 8);
        }
      }
      return { exif: true, gps, orientation };
    }
    p += 2 + len;
  }
  return none;
}
