// Readable page body for each tool: usage steps and a short FAQ, derived from the
// tool's real inputs (calculator fields, example input, modes) and existing i18n
// copy. Used by the React tool page and by scripts/generate-pages.mjs, so the
// static HTML that crawlers read matches what the app renders after it mounts.
import { copy, type Locale } from "./i18n.ts";
import type { Tool } from "./tools.ts";
import { localizedAbout, localizedHow, localizedName, translateField } from "./toolLocales.ts";
import { getCalculator, initialCalculatorValues } from "./calculators.ts";
import { getDeveloperEngine } from "./engines/registry.ts";
import { devExamples, devOptions } from "./toolExamples.ts";
import { labels as qrLabels } from "./qrLabels.ts";

type Fill = Record<string, string>;
const fill = (template: string, values: Fill) => template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");

export const faqTitle: Record<Locale, string> = { en: "FAQ", zh: "常见问题", es: "Preguntas frecuentes", hi: "अक्सर पूछे जाने वाले प्रश्न", ar: "الأسئلة الشائعة", ja: "よくある質問", id: "Pertanyaan umum" };
export const exampleTitle: Record<Locale, string> = { en: "Starting example", zh: "预填示例", es: "Ejemplo inicial", hi: "शुरुआती उदाहरण", ar: "المثال المبدئي", ja: "初期サンプル", id: "Contoh awal" };

const listJoin: Record<Locale, string> = { en: ", ", zh: "、", es: ", ", hi: ", ", ar: "، ", ja: "、", id: ", " };

const devSteps: Record<Locale, { input: string; sample: string; mode: string; run: string; copy: string; copyOnly: string }> = {
  en: { input: "Enter or paste your input in the “{input}” box.", sample: " A sample is already filled in.", mode: "Choose a mode: {options}.", run: "Press “{run}”; the result appears in “{output}”.", copy: "“{copy}” copies the result; “{reset}” restores the starting example.", copyOnly: "“{copy}” copies the result." },
  zh: { input: "在「{input}」框里输入或粘贴内容。", sample: "已预填一个示例。", mode: "选择模式：{options}。", run: "点「{run}」，结果显示在「{output}」框。", copy: "点「{copy}」复制结果，点「{reset}」恢复初始示例。", copyOnly: "点「{copy}」复制结果。" },
  es: { input: "Escribe o pega el contenido en «{input}».", sample: " Ya incluye un ejemplo.", mode: "Elige un modo: {options}.", run: "Pulsa «{run}»; el resultado aparece en «{output}».", copy: "«{copy}» copia el resultado; «{reset}» restaura el ejemplo inicial.", copyOnly: "«{copy}» copia el resultado." },
  hi: { input: "“{input}” बॉक्स में इनपुट लिखें या पेस्ट करें।", sample: " एक उदाहरण पहले से भरा है।", mode: "मोड चुनें: {options}।", run: "“{run}” दबाएँ; नतीजा “{output}” में दिखेगा।", copy: "“{copy}” नतीजा कॉपी करता है; “{reset}” शुरुआती उदाहरण वापस लाता है।", copyOnly: "“{copy}” नतीजा कॉपी करता है।" },
  ar: { input: "اكتب المدخلات أو الصقها في خانة «{input}».", sample: " يوجد مثال مُعبأ مسبقًا.", mode: "اختر الوضع: {options}.", run: "اضغط «{run}»؛ تظهر النتيجة في «{output}».", copy: "يَنسخ «{copy}» النتيجة، ويعيد «{reset}» المثال المبدئي.", copyOnly: "يَنسخ «{copy}» النتيجة." },
  ja: { input: "「{input}」欄に入力するか貼り付けます。", sample: "サンプルが入力済みです。", mode: "モードを選択：{options}。", run: "「{run}」を押すと「{output}」に結果が表示されます。", copy: "「{copy}」で結果をコピー、「{reset}」で初期サンプルに戻します。", copyOnly: "「{copy}」で結果をコピーします。" },
  id: { input: "Ketik atau tempel input di kotak “{input}”.", sample: " Contoh sudah terisi.", mode: "Pilih mode: {options}.", run: "Tekan “{run}”; hasil muncul di “{output}”.", copy: "“{copy}” menyalin hasil; “{reset}” mengembalikan contoh awal.", copyOnly: "“{copy}” menyalin hasil." },
};

const calcSteps: Record<Locale, { fields: string; results: string }> = {
  en: { fields: "Enter your numbers: {fields}.", results: "Results update as you type: {results}." },
  zh: { fields: "填写参数：{fields}。", results: "结果随输入实时更新：{results}。" },
  es: { fields: "Introduce tus datos: {fields}.", results: "Los resultados se actualizan al escribir: {results}." },
  hi: { fields: "अपने आँकड़े दर्ज करें: {fields}।", results: "लिखते ही नतीजे अपडेट होते हैं: {results}।" },
  ar: { fields: "أدخل أرقامك: {fields}.", results: "تتحدّث النتائج أثناء الكتابة: {results}." },
  ja: { fields: "数値を入力します：{fields}。", results: "入力に合わせて結果が更新されます：{results}。" },
  id: { fields: "Isi angka Anda: {fields}.", results: "Hasil diperbarui saat Anda mengetik: {results}." },
};

const qrSteps: Record<Locale, { content: string; options: string; download: string }> = {
  en: { content: "Type text or a link in “{content}”.", options: "Adjust {options} if needed; the preview updates as you type.", download: "Save it with “{png}” or “{svg}”." },
  zh: { content: "在「{content}」里输入文字或链接。", options: "按需调整{options}，预览随输入实时更新。", download: "用「{png}」或「{svg}」保存。" },
  es: { content: "Escribe texto o un enlace en «{content}».", options: "Ajusta {options} si lo necesitas; la vista previa se actualiza al escribir.", download: "Guárdalo con «{png}» o «{svg}»." },
  hi: { content: "“{content}” में टेक्स्ट या लिंक लिखें।", options: "ज़रूरत हो तो {options} बदलें; लिखते ही प्रीव्यू अपडेट होता है।", download: "“{png}” या “{svg}” से सेव करें।" },
  ar: { content: "اكتب نصًا أو رابطًا في «{content}».", options: "عدّل {options} عند الحاجة؛ تتحدّث المعاينة أثناء الكتابة.", download: "احفظه عبر «{png}» أو «{svg}»." },
  ja: { content: "「{content}」にテキストまたはリンクを入力します。", options: "必要に応じて{options}を調整します。プレビューは入力に合わせて更新されます。", download: "「{png}」または「{svg}」で保存します。" },
  id: { content: "Ketik teks atau tautan di “{content}”.", options: "Sesuaikan {options} bila perlu; pratinjau diperbarui saat Anda mengetik.", download: "Simpan dengan “{png}” atau “{svg}”." },
};

const questions: Record<Locale, { what: string; upload: string; advice: string; prices: string }> = {
  en: { what: "What does {name} do?", upload: "Is my data uploaded?", advice: "Is this financial advice?", prices: "Are the prices up to date?" },
  zh: { what: "{name}能做什么？", upload: "我的数据会上传吗？", advice: "这是财务建议吗？", prices: "价格是最新的吗？" },
  es: { what: "¿Qué hace {name}?", upload: "¿Se suben mis datos?", advice: "¿Es asesoramiento financiero?", prices: "¿Los precios están actualizados?" },
  hi: { what: "{name} क्या करता है?", upload: "क्या मेरा डेटा अपलोड होता है?", advice: "क्या यह वित्तीय सलाह है?", prices: "क्या कीमतें अद्यतन हैं?" },
  ar: { what: "ماذا تفعل أداة {name}؟", upload: "هل تُرفع بياناتي؟", advice: "هل هذه نصيحة مالية؟", prices: "هل الأسعار محدّثة؟" },
  ja: { what: "{name}では何ができますか？", upload: "データはアップロードされますか？", advice: "これは金融アドバイスですか？", prices: "価格は最新ですか？" },
  id: { what: "Apa fungsi {name}?", upload: "Apakah data saya diunggah?", advice: "Apakah ini nasihat keuangan?", prices: "Apakah harganya terbaru?" },
};

// The camera reader can upload a Debug report, so it needs its own privacy answer.
const scannerPrivacy: Record<Locale, string> = {
  en: "Scanning is local. Optional Debug reports upload a selected image and diagnostics only with explicit consent and submission.",
  zh: "识别在本机完成。只有在你明确同意并提交可选的 Debug 报告时，才会上传所选图片和诊断信息。",
  es: "El escaneo es local. Los informes Debug opcionales suben una imagen seleccionada y diagnósticos solo con consentimiento y envío explícitos.",
  hi: "स्कैनिंग लोकल होती है। वैकल्पिक Debug रिपोर्ट चुनी गई छवि और डायग्नॉस्टिक्स केवल आपकी स्पष्ट सहमति और सबमिट करने पर अपलोड करती है।",
  ar: "يتم المسح محليًا. لا ترفع تقارير Debug الاختيارية الصورة المختارة وبيانات التشخيص إلا بموافقتك الصريحة وإرسالك لها.",
  ja: "スキャンは端末内で行われます。任意の Debug レポートは、明示的に同意して送信した場合にのみ、選択した画像と診断情報をアップロードします。",
  id: "Pemindaian berjalan lokal. Laporan Debug opsional mengunggah gambar terpilih dan diagnostik hanya dengan persetujuan dan pengiriman eksplisit.",
};

// stepsFromHow: the steps are the existing "how" text split into sentences, so pages show them instead of that paragraph.
export type ToolContent = { steps: string[]; stepsFromHow: boolean; example?: string; faq: { q: string; a: string }[] };

const sentences = (text: string) => text.split(/(?<=[.。])\s*/).map(s => s.trim()).filter(Boolean);


export function toolContent(tool: Tool, locale: Locale): ToolContent {
  const t = copy[locale], join = listJoin[locale];
  let steps: string[] = [], example: string | undefined;
  const calculator = tool.category === "finance" ? getCalculator(tool.kind) : undefined;
  if (calculator) {
    const s = calcSteps[locale];
    const results = calculator.calculate(initialCalculatorValues(calculator)).map(row => translateField(row.label, locale));
    steps = [fill(s.fields, { fields: calculator.fields.map(f => translateField(f.label, locale)).join(join) }), fill(s.results, { results: results.join(join) })];
  } else if (tool.kind === "component-scanner") {
    steps = sentences(localizedHow(tool, locale));
  } else if (tool.kind === "qrcode") {
    const s = qrSteps[locale], l = qrLabels[locale];
    steps = [fill(s.content, { content: l.content }), fill(s.options, { options: [l.correction, l.size, l.margin, l.foreground, l.background].join(join) }), fill(s.download, { png: l.downloadPng, svg: l.downloadSvg })];
  } else if (tool.kind.startsWith("codex-")) {
    // Custom calculators with their own UI: the existing "how" paragraph is the guidance.
    steps = [];
  } else {
    const engine = getDeveloperEngine(tool.kind), s = devSteps[locale];
    example = engine?.example || devExamples[tool.kind] || undefined;
    const options = engine?.options || devOptions[tool.kind];
    steps = [
      fill(s.input, { input: t.input }) + (example ? s.sample : ""),
      ...(options ? [fill(s.mode, { options: options.join(join) })] : []),
      fill(s.run, { run: t.run, output: t.output }),
      // Reset restores the preloaded example; tools without one just clear the box.
      fill(example ? s.copy : s.copyOnly, { copy: t.copy, reset: t.reset }),
    ];
  }
  const q = questions[locale], name = localizedName(tool, locale);
  const faq = [
    { q: fill(q.what, { name }), a: locale === "en" ? tool.about : localizedAbout(tool, locale) },
    { q: q.upload, a: tool.kind === "component-scanner" ? scannerPrivacy[locale] : t.privacyBody },
    ...(tool.category === "finance" ? [{ q: q.advice, a: t.note }] : []),
    ...(tool.category === "ai" ? [{ q: q.prices, a: t.timeSensitive }] : []),
  ];
  return { steps, stepsFromHow: tool.kind === "component-scanner", example, faq };
}
