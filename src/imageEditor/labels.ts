// UI strings for the image editor. en and zh here; es, hi, ar, ja, id in labelsIntl.ts.
// Plain .ts so toolContent.ts (static page steps) can use the tab names too.
import type { Locale } from "../i18n.ts";
import { es, hi, ar, ja, id } from "./labelsIntl.ts";

export type IeLabels = {
  privacy: string;
  dropTitle: string; choose: string; pasteHint: string; formats: string; trySample: string; sampleLandscape: string; sampleLogo: string;
  loading: string; replace: string; dropToReplace: string;
  errHeic: string; errDecode: string; errType: string; reducedNote: string;
  tabs: { crop: string; adjust: string; resize: string; background: string; export: string };
  undo: string; redo: string; reset: string; compare: string; holdCompare: string; before: string;
  aspect: string; free: string; original: string; social: string; socialNames: Record<string, string>;
  rotateFlip: string; rotateLeft: string; rotateRight: string; flipH: string; flipV: string;
  cropSize: string; resetCrop: string; cropHint: string; cropHintTouch: string;
  brightness: string; contrast: string; saturation: string; grayscale: string; resetAdjust: string; adjustHint: string;
  pixels: string; percent: string; width: string; height: string; lockRatio: string; unlockRatio: string; result: string; upscaleNote: string; socialSizeNote: string;
  bgColor: string; transparent: string; custom: string; padTo: string; none: string; margin: string; corners: string; cornersHint: string; transparentPadNote: string;
  format: string; quality: string; lossless: string; jpegFlatten: string; metaRemoved: string; gpsRemoved: string; noMeta: string; limitNote: string; noWebp: string;
  sizeOriginal: string; sizeExport: string; estimating: string; download: string; copyImage: string; copied: string; copyFailed: string; fileName: string;
  shortcuts: string;
};

export const en: IeLabels = {
  privacy: "Your image is never uploaded",
  dropTitle: "Drop an image here", choose: "Choose image", pasteHint: "or paste with Ctrl/⌘ + V", formats: "PNG, JPEG, WebP, GIF, SVG, AVIF", trySample: "No image handy? Try", sampleLandscape: "a photo", sampleLogo: "a transparent logo",
  loading: "Opening…", replace: "Open another", dropToReplace: "Drop to replace the image",
  errHeic: "This browser can't open HEIC photos (Safari can). On iPhone, share the photo as JPEG, or set Settings › Camera › Formats › Most Compatible.", errDecode: "This file couldn't be read as an image. Try PNG, JPEG, WebP, GIF, SVG or AVIF.", errType: "That isn't an image file.", reducedNote: "Very large image: reduced to {size} to stay within this browser's canvas limit.",
  tabs: { crop: "Crop", adjust: "Adjust", resize: "Resize", background: "Background", export: "Export" },
  undo: "Undo", redo: "Redo", reset: "Start over", compare: "Compare", holdCompare: "Hold to see the original", before: "Original",
  aspect: "Aspect ratio", free: "Free", original: "Original", social: "Social media sizes", socialNames: { "ig-square": "Square post", "ig-portrait": "Portrait post", story: "Story / Reel", link: "Link preview", header: "X / Twitter header" },
  rotateFlip: "Rotate & flip", rotateLeft: "Rotate left", rotateRight: "Rotate right", flipH: "Flip horizontal", flipV: "Flip vertical",
  cropSize: "Crop", resetCrop: "Reset crop", cropHint: "Drag the box or its handles. Drag outside the box to draw a new one. Arrow keys move it (Shift = 10×).", cropHintTouch: "Drag the box or its corners. Drag outside the box to draw a new one.",
  brightness: "Brightness", contrast: "Contrast", saturation: "Saturation", grayscale: "Black & white", resetAdjust: "Reset adjustments", adjustHint: "Double-click a slider to reset it.",
  pixels: "Pixels", percent: "Percent", width: "Width", height: "Height", lockRatio: "Keep aspect ratio", unlockRatio: "Aspect ratio unlocked", result: "Output size", upscaleNote: "Larger than the crop: enlarging adds no detail.", socialSizeNote: "Set by the social size preset. Change it here to use a custom size.",
  bgColor: "Background colour", transparent: "Transparent", custom: "Custom colour", padTo: "Extend canvas to", none: "None", margin: "Padding", corners: "Rounded corners", cornersHint: "100% on a square image makes a circle.", transparentPadNote: "Added space and rounded corners stay transparent in PNG and WebP. Pick a colour to fill them.",
  format: "Format", quality: "Quality", lossless: "PNG is lossless: there is no quality setting.", jpegFlatten: "JPEG has no transparency: transparent areas become white. Pick a background colour to use another.", metaRemoved: "EXIF removed: camera model, date and other metadata are not in the export.", gpsRemoved: "This photo contains a GPS location. It is removed from the export.", noMeta: "Exports never contain metadata (EXIF, location).", limitNote: "Output reduced to {size}, the largest image this browser can export.", noWebp: "This browser can't save WebP.",
  sizeOriginal: "Original", sizeExport: "Export", estimating: "Calculating…", download: "Download", copyImage: "Copy image", copied: "Copied", copyFailed: "The browser blocked copying. Use Download instead.", fileName: "File name",
  shortcuts: "⌘/Ctrl+Z undo · ⇧+⌘/Ctrl+Z redo · R rotate · hold \\ to compare · ⌘/Ctrl+S download",
};

export const zh: IeLabels = {
  privacy: "图片不会上传",
  dropTitle: "把图片拖到这里", choose: "选择图片", pasteHint: "也可以按 Ctrl/⌘ + V 粘贴", formats: "支持 PNG、JPEG、WebP、GIF、SVG、AVIF", trySample: "手边没有图片？试试", sampleLandscape: "风景照", sampleLogo: "透明 Logo",
  loading: "正在打开…", replace: "换一张", dropToReplace: "松开即可替换图片",
  errHeic: "这个浏览器打不开 HEIC 照片（Safari 可以）。在 iPhone 上可以把照片以 JPEG 分享出来，或在 设置 › 相机 › 格式 里选「兼容性最佳」。", errDecode: "无法把这个文件当作图片读取，请换 PNG、JPEG、WebP、GIF、SVG 或 AVIF。", errType: "这不是图片文件。", reducedNote: "图片过大：已缩小到 {size}，以免超出浏览器的画布上限。",
  tabs: { crop: "裁剪", adjust: "调色", resize: "尺寸", background: "背景", export: "导出" },
  undo: "撤销", redo: "重做", reset: "重新开始", compare: "对比", holdCompare: "按住查看原图", before: "原图",
  aspect: "比例", free: "自由", original: "原始比例", social: "社交平台尺寸", socialNames: { "ig-square": "方形帖子", "ig-portrait": "竖版帖子", story: "快拍 / 短视频", link: "链接预览图", header: "X / Twitter 头图" },
  rotateFlip: "旋转与翻转", rotateLeft: "向左旋转", rotateRight: "向右旋转", flipH: "水平翻转", flipV: "垂直翻转",
  cropSize: "裁剪", resetCrop: "重置裁剪", cropHint: "拖动裁剪框或边角调整，在框外拖动可重新框选。方向键移动裁剪框（Shift 加速 10 倍）。", cropHintTouch: "拖动裁剪框或边角调整，在框外拖动可重新框选。",
  brightness: "亮度", contrast: "对比度", saturation: "饱和度", grayscale: "黑白", resetAdjust: "重置调色", adjustHint: "双击滑块可恢复默认值。",
  pixels: "像素", percent: "百分比", width: "宽", height: "高", lockRatio: "保持比例", unlockRatio: "比例未锁定", result: "输出尺寸", upscaleNote: "比裁剪区域大：放大不会增加细节。", socialSizeNote: "由社交平台尺寸决定。在这里修改即可使用自定义尺寸。",
  bgColor: "背景色", transparent: "透明", custom: "自定义颜色", padTo: "扩展画布到", none: "不扩展", margin: "留白", corners: "圆角", cornersHint: "方形图片设为 100% 就是圆形。", transparentPadNote: "导出 PNG 和 WebP 时，新增的留白和圆角外是透明的。选一个颜色即可填充。",
  format: "格式", quality: "质量", lossless: "PNG 是无损格式，没有质量设置。", jpegFlatten: "JPEG 不支持透明：透明区域会变成白色。在「背景」里选颜色可换成别的颜色。", metaRemoved: "已去除 EXIF：导出的图片不含相机型号、拍摄时间等元数据。", gpsRemoved: "这张照片带有 GPS 定位，导出时已去除。", noMeta: "导出的图片不含任何元数据（EXIF、定位）。", limitNote: "输出已缩小到 {size}，这是此浏览器能导出的最大尺寸。", noWebp: "这个浏览器无法保存 WebP。",
  sizeOriginal: "原图", sizeExport: "导出", estimating: "计算中…", download: "下载", copyImage: "复制图片", copied: "已复制", copyFailed: "浏览器不允许复制，请改用下载。", fileName: "文件名",
  shortcuts: "⌘/Ctrl+Z 撤销 · ⇧+⌘/Ctrl+Z 重做 · R 旋转 · 按住 \\ 对比原图 · ⌘/Ctrl+S 下载",
};

// Any key a translation lacks falls back to English.
const withEn = (t: Partial<IeLabels>): IeLabels => ({ ...en, ...t, tabs: { ...en.tabs, ...t.tabs }, socialNames: { ...en.socialNames, ...t.socialNames } });
export const labels: Record<Locale, IeLabels> = { en, zh, es: withEn(es), hi: withEn(hi), ar: withEn(ar), ja: withEn(ja), id: withEn(id) };
