// Unit tests for the image editor's pure model (src/imageEditor/model.ts): crop, pad, resize maths,
// export file names and the JPEG metadata scan behind the "EXIF removed" note.
import test from "node:test";
import assert from "node:assert/strict";
import * as M from "../src/imageEditor/model.ts";
import { labels } from "../src/imageEditor/labels.ts";

const R = (over = {}) => ({ ...M.initialRecipe, ...over });

test("aspect presets: centred crop, re-fit around the centre, social sizes set the exact output", () => {
  assert.deepEqual(M.centeredCrop(2400, 1600, 1), { x: 400, y: 0, w: 1600, h: 1600 });
  assert.deepEqual(M.centeredCrop(2400, 1600, 4 / 5), { x: 560, y: 0, w: 1280, h: 1600 });
  const r45 = M.setAspect(R(), "4:5", 2400, 1600);
  assert.deepEqual(r45.crop, { x: 560, y: 0, w: 1280, h: 1600 });
  assert.equal(r45.resize, null);
  const story = M.setAspect(R(), "story", 2400, 1600);
  assert.deepEqual(story.resize, { w: 1080, h: 1920 });
  assert.ok(Math.abs(story.crop.w / story.crop.h - 1080 / 1920) < 0.01);
  // Leaving a social preset drops its forced size.
  assert.equal(M.setAspect(story, "1:1", 2400, 1600).resize, null);
  // "Original" without a crop keeps the whole image.
  assert.equal(M.setAspect(R(), "original", 2400, 1600).crop, null);
});

test("crop box drags stay inside the image and keep a locked ratio", () => {
  const start = { x: 100, y: 100, w: 400, h: 500 };
  const r = M.resizeRect(start, "se", 200, 10, 2400, 1600, 4 / 5);
  assert.equal(r.x, 100); assert.equal(r.y, 100);
  assert.ok(Math.abs(r.w / r.h - 0.8) < 0.01);
  const huge = M.resizeRect(start, "se", 9999, 9999, 2400, 1600, null);
  assert.deepEqual(huge, { x: 100, y: 100, w: 2300, h: 1500 });
  assert.deepEqual(M.moveRect(start, -500, 5000, 2400, 1600), { x: 0, y: 1100, w: 400, h: 500 });
  // Drawing a new box up-left from a point, with and without a ratio.
  assert.deepEqual(M.drawRect(500, 500, 300, 200, 2400, 1600, null), { x: 300, y: 200, w: 200, h: 300 });
  const sq = M.drawRect(500, 500, 300, 450, 2400, 1600, 1);
  assert.equal(sq.w, sq.h); assert.equal(sq.x + sq.w, 500); assert.equal(sq.y + sq.h, 500);
});

test("changing the crop keeps the chosen resize scale, so the output never stretches", () => {
  const r = R({ crop: { x: 0, y: 0, w: 1000, h: 800 }, resize: { w: 500, h: 400 } });
  const next = M.withCrop(r, { x: 0, y: 0, w: 600, h: 600 }, 2400, 1600);
  assert.deepEqual(next.resize, { w: 300, h: 300 });
  // Social presets keep their exact size.
  const social = M.setAspect(R(), "ig-square", 2400, 1600);
  assert.deepEqual(M.withCrop(social, { x: 0, y: 0, w: 900, h: 900 }, 2400, 1600).resize, { w: 1080, h: 1080 });
});

test("quarter turns move the crop with the picture; a social size stays the target", () => {
  const r = R({ crop: { x: 100, y: 50, w: 400, h: 300 }, aspect: "4:3" });
  const cw = M.rotateRecipe(r, 1, 2400, 1600);
  assert.equal(cw.turns, 1);
  assert.deepEqual(cw.crop, { x: 1600 - 50 - 300, y: 100, w: 300, h: 400 });
  assert.equal(cw.aspect, "3:4");
  assert.deepEqual(M.rotateRecipe(cw, -1, 2400, 1600).crop, r.crop);
  const post = M.rotateRecipe(M.setAspect(R(), "ig-portrait", 2400, 1600), 1, 2400, 1600);
  assert.deepEqual(post.resize, { w: 1080, h: 1350 });
  assert.ok(Math.abs(post.crop.w / post.crop.h - 0.8) < 0.01);
  assert.ok(post.crop.x + post.crop.w <= 1600 && post.crop.y + post.crop.h <= 2400);
});

test("padding to a ratio, margins, corner radius and the export size limit", () => {
  assert.deepEqual(M.padLayout(1280, 1600, 1, 0), { W: 1600, H: 1600, x: 160, y: 0 });
  assert.deepEqual(M.padLayout(1000, 500, null, 10), { W: 1100, H: 600, x: 50, y: 50 });
  assert.equal(M.cornerRadius(400, 400, 100), 200);
  const g = M.outputGeometry(2400, 1600, R({ crop: { x: 0, y: 0, w: 1280, h: 1600 }, padRatio: 1 }));
  assert.deepEqual([g.pad.W, g.pad.H], [1600, 1600]);
  assert.deepEqual(M.exportPlan(2400, 1600, R()), { w: 2400, h: 1600, outScale: 1, reduced: false });
  const big = M.exportPlan(8000, 6000, R());
  assert.ok(big.reduced && big.w * big.h <= M.MAX_AREA && Math.abs(big.w / big.h - 4 / 3) < 0.01);
  assert.deepEqual(M.resizeByWidth(1080, 1280, 1600, true, 0), { w: 1080, h: 1350 });
  assert.deepEqual(M.resizeByPercent(50, 1280, 1600), { w: 640, h: 800 });
});

test("export names, sizes and default formats", () => {
  assert.equal(M.outputFilename("IMG_0042.HEIC", "jpeg", 1080, 1350), "IMG_0042-1080x1350.jpg");
  assert.equal(M.outputFilename("photo-1080x1080.png", "webp", 540, 540), "photo-540x540.webp");
  assert.equal(M.outputFilename("a/b:c?.png", "png", 1, 1), "abc-1x1.png");
  assert.equal(M.outputFilename(".png", "png", 2, 2), "image-2x2.png");
  assert.equal(M.formatBytes(1536), "1.5 KB");
  assert.equal(M.formatBytes(1234567), "1.2 MB");
  assert.equal(M.sizeDelta(1000, 180), "−82%");
  assert.equal(M.sizeDelta(1000, 1120), "+12%");
  assert.equal(M.formatOfMime("image/webp"), "webp");
  assert.equal(M.formatOfMime("image/x-unknown"), "png");
  assert.equal(M.defaultFormat("JPEG", false, true), "jpeg");
  assert.equal(M.defaultFormat("GIF", true, true), "png");
  assert.equal(M.defaultFormat("HEIC", false, true), "jpeg");
});

/** A minimal JPEG head: SOI, APP1 Exif with IFD0 (orientation + optional GPS pointer), then SOS. */
function jpegWithExif({ littleEndian = true, gps = true, orientation = 6 } = {}) {
  const entries = [[0x0112, 3, 1, orientation], ...(gps ? [[0x8825, 4, 1, 26]] : [])];
  const tiff = new Uint8Array(8 + 2 + entries.length * 12 + 4);
  const dv = new DataView(tiff.buffer);
  tiff.set(littleEndian ? [0x49, 0x49] : [0x4d, 0x4d]);
  dv.setUint16(2, 42, littleEndian); dv.setUint32(4, 8, littleEndian);
  dv.setUint16(8, entries.length, littleEndian);
  entries.forEach(([tag, type, count, value], i) => {
    const o = 10 + i * 12;
    dv.setUint16(o, tag, littleEndian); dv.setUint16(o + 2, type, littleEndian); dv.setUint32(o + 4, count, littleEndian);
    if (type === 3) dv.setUint16(o + 8, value, littleEndian); else dv.setUint32(o + 8, value, littleEndian);
  });
  const payload = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const len = payload.length + 2;
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe1, len >> 8, len & 255, ...payload, 0xff, 0xda, 0, 2]);
}

test("JPEG metadata scan finds EXIF, GPS and orientation (both byte orders)", () => {
  assert.deepEqual(M.scanJpegMeta(jpegWithExif()), { exif: true, gps: true, orientation: 6 });
  assert.deepEqual(M.scanJpegMeta(jpegWithExif({ littleEndian: false, gps: false, orientation: 1 })), { exif: true, gps: false, orientation: 1 });
  // What canvas export writes: SOI + JFIF APP0, no APP1.
  assert.deepEqual(M.scanJpegMeta(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xda])), { exif: false, gps: false, orientation: 1 });
  assert.equal(M.scanJpegMeta(new Uint8Array([0x89, 0x50, 0x4e, 0x47])).exif, false);
});

test("export clean-up strips EXIF and Photoshop blocks but keeps JFIF and the image data", () => {
  const withExif = jpegWithExif();
  const app13 = [0xff, 0xed, 0, 6, 0x38, 0x42, 0x49, 0x4d];
  const jfif = [0xff, 0xe0, 0, 4, 1, 2];
  const head = [...withExif.slice(0, 2)], rest = [...withExif.slice(2)];
  const input = new Uint8Array([...head, ...jfif, ...app13, ...rest]);
  const out = M.stripJpegMetadata(input);
  assert.equal(M.scanJpegMeta(out).exif, false);
  assert.deepEqual([...out], [0xff, 0xd8, ...jfif, 0xff, 0xda, 0, 2]);
  const clean = new Uint8Array([0xff, 0xd8, ...jfif, 0xff, 0xda, 0, 2]);
  assert.equal(M.stripJpegMetadata(clean), clean);
});

test("every locale has every label (translations fall back to English only for missing keys)", () => {
  for (const [locale, t] of Object.entries(labels)) {
    for (const key of Object.keys(labels.en)) assert.ok(t[key], `${locale}: ${key}`);
    if (locale !== "en") assert.notEqual(t.download, labels.en.download, `${locale} is untranslated`);
  }
});
