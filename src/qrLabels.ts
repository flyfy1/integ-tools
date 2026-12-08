import type { Locale } from "./i18n.ts";

// QR tool UI labels; shared with toolContent.ts for the static page steps.
export const labels: Record<Locale, {
  content: string;
  placeholder: string;
  correction: string;
  size: string;
  margin: string;
  foreground: string;
  background: string;
  downloadPng: string;
  downloadSvg: string;
  ready: string;
  modules: string;
  hint: string;
  error: string;
}> = {
  en: { content: "Text or URL", placeholder: "Enter text or a link", correction: "Error correction", size: "Image size", margin: "Quiet-zone margin", foreground: "Foreground", background: "Background", downloadPng: "Download PNG", downloadSvg: "Download SVG", ready: "Ready to scan", modules: "modules", hint: "For reliable scanning, keep strong contrast and a margin of at least 4.", error: "This content cannot be encoded. Try shorter text." },
  zh: { content: "文本或网址", placeholder: "输入文本或链接", correction: "纠错级别", size: "图片尺寸", margin: "留白边距", foreground: "前景色", background: "背景色", downloadPng: "下载 PNG", downloadSvg: "下载 SVG", ready: "可以扫码", modules: "模块", hint: "为保证识别效果，请保持较强色彩对比，并建议保留至少 4 格边距。", error: "无法编码这些内容，请缩短文本后重试。" },
  es: { content: "Texto o URL", placeholder: "Introduce texto o un enlace", correction: "Corrección de errores", size: "Tamaño de imagen", margin: "Margen silencioso", foreground: "Primer plano", background: "Fondo", downloadPng: "Descargar PNG", downloadSvg: "Descargar SVG", ready: "Listo para escanear", modules: "módulos", hint: "Mantén un contraste alto y un margen mínimo de 4 para facilitar el escaneo.", error: "No se puede codificar este contenido. Prueba con un texto más corto." },
  hi: { content: "टेक्स्ट या URL", placeholder: "टेक्स्ट या लिंक दर्ज करें", correction: "त्रुटि सुधार", size: "इमेज आकार", margin: "खाली बॉर्डर", foreground: "अग्रभूमि", background: "पृष्ठभूमि", downloadPng: "PNG डाउनलोड करें", downloadSvg: "SVG डाउनलोड करें", ready: "स्कैन के लिए तैयार", modules: "मॉड्यूल", hint: "अच्छी स्कैनिंग के लिए स्पष्ट कंट्रास्ट और कम से कम 4 का मार्जिन रखें।", error: "इस सामग्री को एनकोड नहीं किया जा सकता। छोटा टेक्स्ट आज़माएँ।" },
  ar: { content: "نص أو رابط", placeholder: "أدخل نصًا أو رابطًا", correction: "تصحيح الأخطاء", size: "حجم الصورة", margin: "الهامش الهادئ", foreground: "لون المقدمة", background: "لون الخلفية", downloadPng: "تنزيل PNG", downloadSvg: "تنزيل SVG", ready: "جاهز للمسح", modules: "وحدة", hint: "حافظ على تباين قوي وهامش لا يقل عن 4 لضمان سهولة المسح.", error: "تعذر ترميز هذا المحتوى. جرّب نصًا أقصر." },
  ja: { content: "テキストまたは URL", placeholder: "テキストまたはリンクを入力", correction: "誤り訂正", size: "画像サイズ", margin: "余白", foreground: "前景色", background: "背景色", downloadPng: "PNG をダウンロード", downloadSvg: "SVG をダウンロード", ready: "スキャンできます", modules: "モジュール", hint: "読み取りやすくするため、十分なコントラストと 4 以上の余白を保ってください。", error: "この内容はエンコードできません。テキストを短くしてください。" },
  id: { content: "Teks atau URL", placeholder: "Masukkan teks atau tautan", correction: "Koreksi kesalahan", size: "Ukuran gambar", margin: "Margin kosong", foreground: "Warna depan", background: "Latar belakang", downloadPng: "Unduh PNG", downloadSvg: "Unduh SVG", ready: "Siap dipindai", modules: "modul", hint: "Gunakan kontras kuat dan margin minimal 4 agar mudah dipindai.", error: "Konten ini tidak dapat dikodekan. Coba teks yang lebih pendek." },
};
