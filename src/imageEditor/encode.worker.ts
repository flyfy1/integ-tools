/// <reference lib="webworker" />
// Full-resolution render + encode off the main thread, so a 12-megapixel photo never freezes the page.
import { detectFilters, encode, renderOutput } from "./render.ts";
import type { Recipe } from "./model.ts";

type SourceMsg = { type: "source"; id: number; bitmap: ImageBitmap; w: number; h: number };
type EncodeMsg = { type: "encode"; seq: number; id: number; recipe: Recipe; mime: string; quality: number; matte: string | null; outScale: number };

const make = (w: number, h: number) => new OffscreenCanvas(w, h);
const filters = detectFilters(make);
let source: { id: number; bitmap: ImageBitmap; w: number; h: number } | null = null;

self.onmessage = async (event: MessageEvent<SourceMsg | EncodeMsg>) => {
  const m = event.data;
  if (m.type === "source") {
    source?.bitmap.close();
    source = { id: m.id, bitmap: m.bitmap, w: m.w, h: m.h };
    return;
  }
  try {
    if (!source || source.id !== m.id) throw new Error("no source");
    const canvas = renderOutput(source.bitmap, source.w, source.h, m.recipe, { make, filters, scale: 1, outScale: m.outScale, matte: m.matte });
    const blob = await encode(canvas, m.mime, m.quality);
    self.postMessage({ type: "done", seq: m.seq, blob, w: canvas.width, h: canvas.height });
  } catch (error) {
    self.postMessage({ type: "error", seq: m.seq, message: String((error as Error)?.message || error) });
  }
};
