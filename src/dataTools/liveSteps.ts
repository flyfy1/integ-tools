// "How to use" step for the data & text tools: they update live (no Run button), so the
// static page describes that instead of "press Run, read the Output box".
import type { Locale } from "../i18n.ts";

/** Kinds rendered by src/dataTools (see dataTools/index.tsx). */
export const dataLiveKinds = new Set(["json", "diff", "regex", "markdown", "csv", "yaml", "json-typescript", "jsonl", "jsonpath", "xml", "sql", "lines", "case", "wordcount", "lorem", "slug", "html", "unicode", "redactor", "tokens"]);

type Variant = "default" | "stats" | "case" | "json" | "lorem";
const steps: Record<Locale, Record<Variant, string>> = {
  en: {
    default: "The result updates as you type. Use Copy (or Download) to take it; Reset brings back the example.",
    stats: "The counts update as you type; Reset brings back the example.",
    case: "Every format updates as you type; use the copy button next to the one you need. Reset brings back the example.",
    json: "Validation and the tree update as you type; Format or Minify rewrites the text. Very large files wait for Ctrl/⌘ + Enter.",
    lorem: "The text updates as you change the settings; ↻ New text gives a fresh batch and Copy takes it all.",
  },
  zh: {
    default: "结果随输入实时更新。用「复制」（或「下载」）取走结果，「重置」恢复示例。",
    stats: "统计结果随输入实时更新，「重置」恢复示例。",
    case: "所有格式随输入实时更新，点需要的那一行旁边的复制按钮即可。「重置」恢复示例。",
    json: "校验结果和树形视图随输入实时更新；「格式化」或「压缩」会改写文本。很大的文件需按 Ctrl/⌘ + Enter 解析。",
    lorem: "修改设置后文本立即更新；「↻ 换一批」重新生成，「复制」取走全部文本。",
  },
  es: {
    default: "El resultado se actualiza mientras escribes. Usa Copiar (o Descargar) para llevártelo; Restablecer recupera el ejemplo.",
    stats: "Los recuentos se actualizan mientras escribes; Restablecer recupera el ejemplo.",
    case: "Todos los formatos se actualizan mientras escribes; usa el botón de copiar junto al que necesites. Restablecer recupera el ejemplo.",
    json: "La validación y el árbol se actualizan mientras escribes; Formatear o Minificar reescribe el texto. Los archivos muy grandes esperan a Ctrl/⌘ + Enter.",
    lorem: "El texto se actualiza al cambiar los ajustes; ↻ genera otro lote y Copiar lo copia todo.",
  },
  hi: {
    default: "टाइप करते ही नतीजा अपडेट होता है। उसे लेने के लिए कॉपी (या डाउनलोड) दबाएँ; रीसेट उदाहरण वापस लाता है।",
    stats: "टाइप करते ही गिनती अपडेट होती है; रीसेट उदाहरण वापस लाता है।",
    case: "टाइप करते ही हर फ़ॉर्मैट अपडेट होता है; जिसकी ज़रूरत हो उसके पास वाला कॉपी बटन दबाएँ। रीसेट उदाहरण वापस लाता है।",
    json: "टाइप करते ही जाँच और ट्री अपडेट होते हैं; फ़ॉर्मैट या मिनिफ़ाई टेक्स्ट को दोबारा लिखता है। बहुत बड़ी फ़ाइलें Ctrl/⌘ + Enter का इंतज़ार करती हैं।",
    lorem: "सेटिंग बदलते ही टेक्स्ट अपडेट होता है; ↻ नया बैच बनाता है और कॉपी पूरा टेक्स्ट कॉपी करता है।",
  },
  ar: {
    default: "تتحدث النتيجة أثناء الكتابة. استخدم النسخ (أو التنزيل) لأخذها؛ وتعيد «إعادة ضبط» المثال.",
    stats: "تتحدث الأعداد أثناء الكتابة؛ وتعيد «إعادة ضبط» المثال.",
    case: "تتحدث كل الصيغ أثناء الكتابة؛ استخدم زر النسخ بجانب الصيغة التي تحتاجها. وتعيد «إعادة ضبط» المثال.",
    json: "يتحدث التحقق والشجرة أثناء الكتابة؛ ويعيد التنسيق أو التصغير كتابة النص. الملفات الكبيرة جدًا تنتظر Ctrl/⌘ + Enter.",
    lorem: "يتحدث النص عند تغيير الإعدادات؛ ↻ يولّد دفعة جديدة والنسخ ينسخ النص كله.",
  },
  ja: {
    default: "入力に合わせて結果が更新されます。コピー（またはダウンロード）で取り出し、リセットで例に戻せます。",
    stats: "入力に合わせて集計が更新されます。リセットで例に戻せます。",
    case: "入力に合わせてすべての形式が更新されます。必要な行の横のコピーボタンを使ってください。リセットで例に戻せます。",
    json: "入力に合わせて検証結果とツリーが更新されます。整形・圧縮はテキストを書き換えます。非常に大きなファイルは Ctrl/⌘ + Enter で解析します。",
    lorem: "設定を変えるとすぐにテキストが更新されます。↻ で別のテキストを生成し、コピーで全文をコピーできます。",
  },
  id: {
    default: "Hasil diperbarui saat Anda mengetik. Gunakan Salin (atau Unduh) untuk mengambilnya; Atur ulang mengembalikan contoh.",
    stats: "Hitungan diperbarui saat Anda mengetik; Atur ulang mengembalikan contoh.",
    case: "Semua format diperbarui saat Anda mengetik; gunakan tombol salin di samping format yang Anda perlukan. Atur ulang mengembalikan contoh.",
    json: "Validasi dan pohon diperbarui saat Anda mengetik; Format atau Minify menulis ulang teks. File yang sangat besar menunggu Ctrl/⌘ + Enter.",
    lorem: "Teks diperbarui saat pengaturan diubah; ↻ membuat teks baru dan Salin menyalin semuanya.",
  },
};

export function dataLiveStep(kind: string, locale: Locale): string {
  const variant: Variant = kind === "wordcount" || kind === "tokens" ? "stats" : kind === "case" ? "case" : kind === "json" ? "json" : kind === "lorem" ? "lorem" : "default";
  return (steps[locale] || steps.en)[variant];
}
