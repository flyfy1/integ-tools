// UI strings for the image editor. en and zh here; es, hi, ar, ja, id in labelsIntl.ts.
// Plain .ts so toolContent.ts (static page steps) can use the tab names too.
import type { Locale } from "../i18n.ts";
import { es, hi, ar, ja, id } from "./labelsIntl.ts";

export type IeLabels = {
  privacy: string;
  dropTitle: string; dropOr: string; choose: string; pasteHint: string; formats: string; trySample: string; sampleLandscape: string; sampleLogo: string;
  loading: string; replace: string; dropToReplace: string;
  errHeic: string; errDecode: string; errType: string; reducedNote: string;
  tabs: { crop: string; adjust: string; resize: string; background: string; export: string };
  undo: string; redo: string; reset: string; holdCompare: string; compare: string; before: string; after: string;
  aspect: string; free: string; original: string; social: string; socialNames: Record<string, string>;
  rotateFlip: string; rotateLeft: string; rotateRight: string; flipH: string; flipV: string;
  straighten: string; position: string; done: string; resetCrop: string; cropHint: string; cropHintTouch: string;
  brightness: string; contrast: string; saturation: string; grayscale: string; resetAdjust: string;
  pixels: string; percent: string; width: string; height: string; lockRatio: string; unlockRatio: string; scale: string; result: string; upscaleNote: string;
  bgColor: string; transparent: string; custom: string; padTo: string; none: string; margin: string; corners: string; cornersHint: string; noAlphaNote: string; transparentPadNote: string;
  format: string; quality: string; lossless: string; notSupported: string; jpegFlatten: string; metaRemoved: string; gpsRemoved: string; noMeta: string; limitNote: string;
  original2: string; output: string; estimating: string; download: string; copyImage: string; copied: string; copyFailed: string; smaller: string; larger: string;
  shortcuts: string;
};

export const en: IeLabels = {
  privacy: "Runs locally · nothing is uploaded",
  dropTitle: "Drop an image here", dropOr: "or", choose: "Choose image", pasteHint: "You can also paste with Ctrl/⌘ + V", formats: "PNG, JPEG, WebP, GIF, SVG, AVIF", trySample: "Try a sample:", sampleLandscape: "Photo", sampleLogo: "Transparent logo",
  loading: "Opening…", replace: "Open another image", dropToReplace: "Drop to replace the image",
  errHeic: "This browser can't open HEIC photos (Safari can). On iPhone, share the photo as JPEG, or set Settings › Camera › Formats › Most Compatible.", errDecode: "This file couldn't be read as an image. Try PNG, JPEG, WebP, GIF, SVG or AVIF.", errType: "That isn't an image file.", reducedNote: "Very large image: reduced to {size} to stay within this browser's canvas limit.",
  tabs: { crop: "Crop", adjust: "Adjust", resize: "Resize", background: "Background", export: "Export" },
  undo: "Undo", redo: "Redo", reset: "Reset all edits", holdCompare: "Hold to see the original", compare: "Compare", before: "Before", after: "After",
  aspect: "Aspect ratio", free: "Free", original: "Original", social: "Social sizes (crop + exact size)", socialNames: { "ig-square": "Square post", "ig-portrait": "Portrait post", story: "Story / Reel", link: "Link preview", header: "X / Twitter header" },
  rotateFlip: "Rotate & flip", rotateLeft: "Rotate left", rotateRight: "Rotate right", flipH: "Flip horizontal", flipV: "Flip vertical",
  straighten: "Straighten", position: "Position & size (px)", done: "Done", resetCrop: "Reset crop", cropHint: "Drag the box or its handles · drag outside to draw a new box · arrow keys nudge (Shift ×10) · Enter = done", cropHintTouch: "Drag the box or its handles; pinch to zoom the crop.",
  brightness: "Brightness", contrast: "Contrast", saturation: "Saturation", grayscale: "Black & white", resetAdjust: "Reset adjustments",
  pixels: "Pixels", percent: "Percent", width: "Width", height: "Height", lockRatio: "Aspect ratio locked", unlockRatio: "Aspect ratio unlocked", scale: "Scale", result: "Result", upscaleNote: "Larger than the original: enlarging adds no detail.",
  bgColor: "Background colour", transparent: "Transparent", custom: "Custom colour", padTo: "Extend canvas to", none: "None", margin: "Margin", corners: "Rounded corners", cornersHint: "100% on a square makes a circle.", noAlphaNote: "This image has no transparent areas: the colour shows in the margin, the extended canvas and behind rounded corners.", transparentPadNote: "Added space stays transparent. Pick a colour to fill it.",
  format: "Format", quality: "Quality", lossless: "Lossless: quality is always 100%.", notSupported: "This browser can't save {format}.", jpegFlatten: "JPEG has no transparency: transparent areas become white. Choose a background colour to use another.", metaRemoved: "Metadata removed: camera details and EXIF are not in the export.", gpsRemoved: "The original contains a GPS location. It is removed from the export.", noMeta: "Exports never include metadata (EXIF, location).", limitNote: "Output reduced to {size}, the largest canvas this browser can export.",
  original2: "Original", output: "Export", estimating: "Calculating…", download: "Download", copyImage: "Copy image", copied: "Copied", copyFailed: "Copy blocked by the browser", smaller: "smaller", larger: "larger",
  shortcuts: "⌘/Ctrl + Z undo · ⇧ + ⌘/Ctrl + Z redo",
};

export const zh: IeLabels = {
  privacy: "本地运行 · 不会上传数据",
  dropTitle: "把图片拖到这里", dropOr: "或", choose: "选择图片", pasteHint: "也可以按 Ctrl/⌘ + V 粘贴", formats: "支持 PNG、JPEG、WebP、GIF、SVG、AVIF", trySample: "试试示例：", sampleLandscape: "风景照", sampleLogo: "透明 Logo",
  loading: "正在打开…", replace: "换一张图片", dropToReplace: "松开即可替换图片",
  errHeic: "这个浏览器打不开 HEIC 照片（Safari 可以）。在 iPhone 上可以把照片以 JPEG 分享出来，或在 设置 › 相机 › 格式 里选「兼容性最佳」。", errDecode: "无法把这个文件当作图片读取，请换 PNG、JPEG、WebP、GIF、SVG 或 AVIF。", errType: "这不是图片文件。", reducedNote: "图片过大：已缩小到 {size}，以免超出浏览器的画布上限。",
  tabs: { crop: "裁剪", adjust: "调色", resize: "调整大小", background: "背景", export: "导出" },
  undo: "撤销", redo: "重做", reset: "撤销全部修改", holdCompare: "按住查看原图", compare: "对比", before: "原图", after: "效果",
  aspect: "比例", free: "自由", original: "原始比例", social: "社交平台尺寸（裁剪并输出精确尺寸）", socialNames: { "ig-square": "方形帖子", "ig-portrait": "竖版帖子", story: "快拍 / 短视频封面", link: "链接预览图", header: "X / Twitter 头图" },
  rotateFlip: "旋转与翻转", rotateLeft: "向左旋转", rotateRight: "向右旋转", flipH: "水平翻转", flipV: "垂直翻转",
  straighten: "拉直", position: "位置与尺寸（像素）", done: "完成", resetCrop: "重置裁剪", cropHint: "拖动裁剪框或边角调整 · 在框外拖动可重新框选 · 方向键微调（Shift ×10）· Enter 完成", cropHintTouch: "拖动裁剪框或边角；双指捏合缩放裁剪范围。",
  brightness: "亮度", contrast: "对比度", saturation: "饱和度", grayscale: "黑白", resetAdjust: "重置调色",
  pixels: "像素", percent: "百分比", width: "宽", height: "高", lockRatio: "已锁定比例", unlockRatio: "未锁定比例", scale: "缩放", result: "结果", upscaleNote: "比原图大：放大不会增加细节。",
  bgColor: "背景色", transparent: "透明", custom: "自定义颜色", padTo: "扩展画布到", none: "不扩展", margin: "留白", corners: "圆角", cornersHint: "方形图片设为 100% 就是圆形。", noAlphaNote: "这张图没有透明区域：背景色会出现在留白、扩展的画布和圆角后面。", transparentPadNote: "新增的区域是透明的，选一个颜色即可填充。",
  format: "格式", quality: "质量", lossless: "无损格式，质量固定 100%。", notSupported: "这个浏览器无法保存 {format}。", jpegFlatten: "JPEG 不支持透明：透明区域会变成白色。在「背景」里选颜色可换成别的颜色。", metaRemoved: "已移除元数据：导出的图片不含相机信息和 EXIF。", gpsRemoved: "原图带有 GPS 定位，导出时已移除。", noMeta: "导出的图片不含任何元数据（EXIF、定位）。", limitNote: "输出已缩小到 {size}，这是此浏览器能导出的最大画布。",
  original2: "原图", output: "导出", estimating: "计算中…", download: "下载", copyImage: "复制图片", copied: "已复制", copyFailed: "浏览器拒绝了复制", smaller: "更小", larger: "更大",
  shortcuts: "⌘/Ctrl + Z 撤销 · ⇧ + ⌘/Ctrl + Z 重做",
};

export const labels: Record<Locale, IeLabels> = { en, zh, es, hi, ar, ja, id };
