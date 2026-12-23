// Readable page body for each tool: usage steps and a short FAQ, derived from the
// tool's real inputs (calculator fields, example input, modes) and existing i18n
// copy. Used by the React tool page and by scripts/generate-pages.mjs, so the
// static HTML that crawlers read matches what the app renders after it mounts.
import { copy, type Locale } from "./i18n.ts";
import { tools, type Tool } from "./tools.ts";
import { localizedAbout, localizedDescription, localizedHow, localizedName, translateField, translateResultValue } from "./toolLocales.ts";
import { escapeHtml, fromBase64, toBase64 } from "./algorithms.ts";
import { csvText, parsePlain, toCsvTable, toYaml } from "./dataTools/jsonConvert.ts";
import { getCalculator, initialCalculatorValues } from "./calculators.ts";
import { getDeveloperEngine } from "./engines/registry.ts";
import { devExamples, devOptions } from "./toolExamples.ts";
import { labels as qrLabels } from "./qrLabels.ts";
import { labels as ieLabels } from "./imageEditor/labels.ts";
import { localizedIntro } from "./localizedIntro.ts";
import { liveKeepsModes, liveKinds, liveStep } from "./devkit/kinds.ts";
import { dataLiveKinds, dataLiveStep } from "./dataTools/liveSteps.ts";
import { buildDataUri } from "./devkit/encoding.ts";

type Fill = Record<string, string>;
const fill = (template: string, values: Fill) => template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");

export const faqTitle: Record<Locale, string> = { en: "FAQ", zh: "常见问题", es: "Preguntas frecuentes", hi: "अक्सर पूछे जाने वाले प्रश्न", ar: "الأسئلة الشائعة", ja: "よくある質問", id: "Pertanyaan umum" };
export const exampleTitle: Record<Locale, string> = { en: "Starting example", zh: "预填示例", es: "Ejemplo inicial", hi: "शुरुआती उदाहरण", ar: "المثال المبدئي", ja: "初期サンプル", id: "Contoh awal" };

export const relatedTitle: Record<Locale, string> = { en: "Related tools", zh: "相关工具", es: "Herramientas relacionadas", hi: "संबंधित टूल", ar: "أدوات ذات صلة", ja: "関連ツール", id: "Alat terkait" };
export const languagesTitle: Record<Locale, string> = { en: "This tool in other languages", zh: "此工具的其他语言版本", es: "Esta herramienta en otros idiomas", hi: "यह टूल अन्य भाषाओं में", ar: "هذه الأداة بلغات أخرى", ja: "このツールの他の言語版", id: "Alat ini dalam bahasa lain" };
export const languageNames: Record<Locale, string> = { en: "English", zh: "中文", es: "Español", hi: "हिन्दी", ar: "العربية", ja: "日本語", id: "Bahasa Indonesia" };
export const startingValuesTitle: Record<Locale, string> = { en: "With the starting values", zh: "按初始值计算", es: "Con los valores iniciales", hi: "शुरुआती मानों के साथ", ar: "بالقيم المبدئية", ja: "初期値での計算", id: "Dengan nilai awal" };

// One sentence per tool built from its real fields, results and modes. It makes the meta
// description and the first FAQ answer specific to the tool instead of repeating the tagline.
const summaries: Record<Locale, { calc: string; modes: string; sample: string }> = {
  en: { calc: "Enter {fields} to get {results}.", modes: "Modes: {options}.", sample: "For example, the input {input} gives {output}." },
  zh: { calc: "输入{fields}，得到{results}。", modes: "可选模式：{options}。", sample: "例如，输入 {input} 得到 {output}。" },
  es: { calc: "Introduce {fields} y obtén {results}.", modes: "Modos: {options}.", sample: "Por ejemplo, la entrada {input} da {output}." },
  hi: { calc: "{fields} दर्ज करें और {results} पाएँ।", modes: "मोड: {options}।", sample: "उदाहरण: इनपुट {input} का नतीजा {output} है।" },
  ar: { calc: "أدخل {fields} لتحصل على {results}.", modes: "الأوضاع: {options}.", sample: "مثال: المدخل {input} يعطي {output}." },
  ja: { calc: "{fields}を入力すると、{results}が求められます。", modes: "モード：{options}。", sample: "例：{input} を入力すると {output} になります。" },
  id: { calc: "Masukkan {fields} untuk mendapatkan {results}.", modes: "Mode: {options}.", sample: "Contoh: input {input} menghasilkan {output}." },
};

// Sample output for the built-in tools whose result is deterministic. Same expressions as
// DeveloperTool.run in App.tsx (first mode), so the page shows what pressing Run really returns.
const cap = (x: string) => x ? x[0].toUpperCase() + x.slice(1).toLowerCase() : "";
const builtinSamples: Record<string, (a: string) => string> = {
  json: a => JSON.stringify(JSON.parse(a), null, 2),
  yaml: a => toYaml(parsePlain(a)),
  csv: a => csvText(toCsvTable(parsePlain(a)), ",", true),
  base64: a => toBase64(a),
  url: a => encodeURIComponent(a),
  html: a => escapeHtml(a),
  unicode: a => [...a].map(c => c.codePointAt(0)! > 127 ? `\\u{${c.codePointAt(0)!.toString(16)}}` : c).join(""),
  jwt: a => { const p = a.split("."); const dec = (x: string) => JSON.parse(fromBase64(x)); const payload = dec(p[1]); return JSON.stringify({ header: dec(p[0]), payload, expires: payload.exp ? new Date(payload.exp * 1000).toISOString() : null, warning: "Decoded only — signature not verified." }, null, 2); },
  case: a => { const w = a.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean); return `camelCase: ${w[0]?.toLowerCase() || ""}${w.slice(1).map(cap).join("")}\nsnake_case: ${w.map(x => x.toLowerCase()).join("_")}\nkebab-case: ${w.map(x => x.toLowerCase()).join("-")}\nPascalCase: ${w.map(cap).join("")}`; },
  lines: a => [...new Set(a.split("\n").filter(Boolean))].sort().join("\n"),
  headers: a => JSON.stringify(Object.fromEntries(a.split("\n").map(x => { const i = x.indexOf(":"); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; })), null, 2),
  datauri: a => buildDataUri(new TextEncoder().encode(a), "text/plain"),
  slug: a => a.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, ""),
};
// Engines whose starting example depends on the visitor (their own user agent) get no fixed sample.
const noSample = new Set(["useragent"]);
const clip = (text: string) => { const lines = text.split("\n"); const cut = lines.slice(0, 14).join("\n").slice(0, 700); return cut.length < text.length ? cut + "\n…" : cut; };

function sampleOutput(kind: string, example: string | undefined): string | undefined {
  if (!example || noSample.has(kind)) return undefined;
  try {
    const engine = getDeveloperEngine(kind);
    const result = engine ? engine.run({ input: example, secondary: engine.secondaryExample || "", option: engine.options?.[0] || "" }) : builtinSamples[kind]?.(example);
    return typeof result === "string" && result.trim() ? clip(result) : undefined;
  } catch { return undefined; }
}

// Same-category neighbours in catalog order (the list keeps similar tools together), wrapping
// around; small categories are topped up from the rest of the catalog.
export function relatedTools(tool: Tool, count = 6): Tool[] {
  const same = tools.filter(x => x.category === tool.category), at = same.findIndex(x => x.slug === tool.slug);
  const ring = [...same.slice(at + 1), ...same.slice(0, Math.max(0, at))];
  const rest = tools.filter(x => x.category !== tool.category);
  return [...ring, ...rest].slice(0, count);
}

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

// Image editor: one step per panel, named as on screen. Replaces the generic "how" sentence.
const ieSteps: Record<Locale, string[]> = {
  en: ["Drop, paste or choose an image: PNG, JPEG, WebP, GIF, SVG or AVIF.", "“{crop}”: drag the box or pick a ratio or a social media size; rotate and flip.", "“{adjust}”, “{resize}” and “{background}” change colours, size, padding and rounded corners. The preview updates as you go; undo and redo are always there.", "“{export}”: choose PNG, JPEG or WebP and the quality, compare the file size with the original, then download. EXIF and GPS data are removed."],
  zh: ["拖入、粘贴或选择一张图片：PNG、JPEG、WebP、GIF、SVG 或 AVIF。", "「{crop}」：拖动裁剪框，或选比例、社交平台尺寸；可旋转和翻转。", "「{adjust}」「{resize}」「{background}」调整颜色、尺寸、留白和圆角，预览实时更新，随时可以撤销、重做。", "「{export}」：选 PNG、JPEG 或 WebP 和质量，对比与原图的文件大小后下载。EXIF 和 GPS 信息会被去除。"],
  es: ["Arrastra, pega o elige una imagen: PNG, JPEG, WebP, GIF, SVG o AVIF.", "«{crop}»: arrastra el recuadro o elige una proporción o un tamaño para redes sociales; gira y voltea.", "«{adjust}», «{resize}» y «{background}» cambian colores, tamaño, márgenes y esquinas redondeadas. La vista previa se actualiza al instante; siempre puedes deshacer y rehacer.", "«{export}»: elige PNG, JPEG o WebP y la calidad, compara el tamaño con el original y descarga. Se eliminan los datos EXIF y GPS."],
  hi: ["इमेज खींचकर छोड़ें, पेस्ट करें या चुनें: PNG, JPEG, WebP, GIF, SVG या AVIF।", "“{crop}”: बॉक्स खींचें या कोई अनुपात या सोशल मीडिया साइज़ चुनें; घुमाएँ और पलटें।", "“{adjust}”, “{resize}” और “{background}” से रंग, साइज़, पैडिंग और गोल कोने बदलें। प्रीव्यू तुरंत अपडेट होता है; अनडू और रीडू हमेशा उपलब्ध हैं।", "“{export}”: PNG, JPEG या WebP और क्वालिटी चुनें, मूल फ़ाइल से साइज़ की तुलना करें और डाउनलोड करें। EXIF और GPS डेटा हटा दिया जाता है।"],
  ar: ["اسحب صورة أو الصقها أو اخترها: PNG أو JPEG أو WebP أو GIF أو SVG أو AVIF.", "«{crop}»: اسحب الإطار أو اختر نسبة أو مقاسًا لوسائل التواصل؛ دوّر واقلب.", "«{adjust}» و«{resize}» و«{background}» لتغيير الألوان والحجم والهوامش والزوايا المستديرة. تتحدّث المعاينة فورًا، ويمكنك التراجع والإعادة دائمًا.", "«{export}»: اختر PNG أو JPEG أو WebP والجودة، وقارن حجم الملف بالأصل ثم نزّله. تُزال بيانات EXIF وGPS."],
  ja: ["画像をドロップ、貼り付け、または選択します（PNG・JPEG・WebP・GIF・SVG・AVIF）。", "「{crop}」：枠をドラッグするか、比率や SNS 向けサイズを選びます。回転・反転もできます。", "「{adjust}」「{resize}」「{background}」で色、サイズ、余白、角丸を調整します。プレビューはすぐ更新され、いつでも元に戻す・やり直しができます。", "「{export}」：PNG・JPEG・WebP と画質を選び、元画像とファイルサイズを比べてからダウンロードします。EXIF と GPS 情報は削除されます。"],
  id: ["Seret, tempel, atau pilih gambar: PNG, JPEG, WebP, GIF, SVG, atau AVIF.", "“{crop}”: seret kotak atau pilih rasio atau ukuran media sosial; putar dan balik.", "“{adjust}”, “{resize}”, dan “{background}” mengubah warna, ukuran, padding, dan sudut membulat. Pratinjau langsung diperbarui; urungkan dan ulangi selalu tersedia.", "“{export}”: pilih PNG, JPEG, atau WebP dan kualitasnya, bandingkan ukuran file dengan aslinya, lalu unduh. Data EXIF dan GPS dihapus."],
};
const iePrivacy: Record<Locale, string> = {
  en: "No. The image is opened, edited and encoded only in this browser; nothing is uploaded. Exported files contain no EXIF metadata or GPS location.",
  zh: "不会。图片的打开、编辑和导出都只在这个浏览器里完成，不会上传。导出的文件不含 EXIF 元数据和 GPS 定位。",
  es: "No. La imagen se abre, edita y codifica solo en este navegador; no se sube nada. Los archivos exportados no contienen metadatos EXIF ni ubicación GPS.",
  hi: "नहीं। इमेज केवल इसी ब्राउज़र में खुलती, एडिट और एक्सपोर्ट होती है; कुछ भी अपलोड नहीं होता। एक्सपोर्ट की गई फ़ाइल में EXIF मेटाडेटा या GPS लोकेशन नहीं होती।",
  ar: "لا. تُفتح الصورة وتُحرَّر وتُصدَّر داخل هذا المتصفح فقط، ولا يُرفع أي شيء. لا تحتوي الملفات المصدَّرة على بيانات EXIF أو موقع GPS.",
  ja: "いいえ。画像の読み込み・編集・書き出しはすべてこのブラウザ内で行われ、アップロードされません。書き出したファイルには EXIF メタデータや GPS 位置情報は含まれません。",
  id: "Tidak. Gambar dibuka, diedit, dan dienkode hanya di browser ini; tidak ada yang diunggah. File hasil ekspor tidak berisi metadata EXIF atau lokasi GPS.",
};

// Practice sheets: the explanation and most of the FAQ live in worksheets/text (lazy).
const sheetSteps: Record<Locale, { names: string; text: string; settings: string; print: string }> = {
  en: { names: "Type a name, or paste a class list with one name per line.", text: "Type words, sentences or letters, or start from one of the examples.", settings: "The preview changes as you type. Adjust the letter size, dashed or gray letters, rows and paper if you need to.", print: "Press “Download PDF” for one file with all pages, or “Print”. Print at 100% to keep the letter size." },
  zh: { names: "输入一个名字，或粘贴全班名单，一行一个。", text: "输入单词、句子或字母，也可以从示例开始。", settings: "预览随输入更新。需要时再调整字高、虚线或浅灰、行数和纸张。", print: "点「下载 PDF」得到包含所有页的一个文件，或点「打印」。打印比例选 100%，字的大小才准确。" },
  es: { names: "Escribe un nombre o pega la lista de la clase, un nombre por línea.", text: "Escribe palabras, frases o letras, o empieza con un ejemplo.", settings: "La vista previa cambia mientras escribes. Ajusta si hace falta el tamaño, el tipo de trazo, las filas y el papel.", print: "Pulsa «Descargar PDF» para obtener un archivo con todas las páginas, o «Imprimir». Imprime al 100 % para conservar el tamaño." },
  hi: { names: "एक नाम लिखें, या कक्षा की सूची पेस्ट करें, हर पंक्ति में एक नाम।", text: "शब्द, वाक्य या अक्षर लिखें, या किसी उदाहरण से शुरू करें।", settings: "लिखते ही प्रीव्यू बदलता है। ज़रूरत हो तो आकार, डैश या ग्रे अक्षर, पंक्तियाँ और काग़ज़ बदलें।", print: "“PDF डाउनलोड करें” से सारे पेज एक फ़ाइल में मिलते हैं, या “प्रिंट करें” दबाएँ। सही आकार के लिए 100% पर प्रिंट करें।" },
  ar: { names: "اكتب اسمًا أو الصق قائمة الصف، اسم واحد في كل سطر.", text: "اكتب كلمات أو جملًا أو حروفًا إنجليزية، أو ابدأ بأحد الأمثلة.", settings: "تتغير المعاينة أثناء الكتابة. عدّل المقاس ونوع الحروف والأسطر والورق عند الحاجة.", print: "اضغط «تنزيل PDF» للحصول على ملف واحد بكل الصفحات، أو «طباعة». اطبع بنسبة 100% للحفاظ على المقاس." },
  ja: { names: "名前を入力するか、クラスの名簿を 1 行 1 人で貼り付けます。", text: "単語・文・文字を入力するか、例から始めます。", settings: "プレビューは入力に合わせて変わります。必要に応じて大きさ、点線かグレー、行数、用紙を調整します。", print: "「PDF をダウンロード」で全ページを 1 つのファイルに保存、または「印刷」を押します。大きさを保つには倍率 100% で印刷します。" },
  id: { names: "Ketik satu nama, atau tempel daftar kelas dengan satu nama per baris.", text: "Ketik kata, kalimat, atau huruf, atau mulai dari salah satu contoh.", settings: "Pratinjau berubah saat Anda mengetik. Bila perlu, atur ukuran, jenis huruf, jumlah baris, dan kertas.", print: "Tekan “Unduh PDF” untuk satu file berisi semua halaman, atau “Cetak”. Cetak pada skala 100% agar ukurannya tepat." },
};

// VRAM calculator: names the two directions in words; the explanation and most of the FAQ live in llmVram/ (lazy).
const vramSteps: Record<Locale, string[]> = {
  en: ["Under “What can I run?”, choose a card, a Mac or a number of GB. The list shows each model’s best level that fits.", "Click a model, or open “Will it fit?”, to see weights, KV cache and overhead for any level.", "Set the context length you really use; long contexts can need many GB.", "“Copy link” saves the current settings in the address."],
  zh: ["在「我能跑哪些模型？」里选显卡、Mac 或直接填 GB，列表会给出每个模型放得下的最高档位。", "点模型名，或切到「这个模型放得下吗？」，查看任意档位的权重、KV 缓存和额外开销。", "按实际使用设置上下文长度，长上下文可能多占很多显存。", "「复制链接」会把当前设置写进网址。"],
  es: ["En «¿Qué puedo ejecutar?», elige una tarjeta, un Mac o una cantidad de GB. La lista muestra el mejor nivel que cabe de cada modelo.", "Pulsa un modelo o abre «¿Cabe este modelo?» para ver pesos, caché KV y extra en cualquier nivel.", "Indica el contexto que usas de verdad: uno largo puede necesitar muchos GB.", "«Copiar enlace» guarda los ajustes en la dirección."],
  hi: ["“मेरे हार्डवेयर पर क्या चलेगा?” में कार्ड, Mac या GB चुनें। सूची हर मॉडल का सबसे अच्छा स्तर दिखाती है जो आ जाता है।", "मॉडल पर क्लिक करें या “क्या यह मॉडल आएगा?” खोलें और किसी भी स्तर के वेट्स, KV कैश और अतिरिक्त जगह देखें।", "कॉन्टेक्स्ट उतना रखें जितना सच में चाहिए; लंबा कॉन्टेक्स्ट कई GB ले सकता है।", "“लिंक कॉपी करें” मौजूदा सेटिंग पते में सेव करता है।"],
  ar: ["في «ما الذي يمكنني تشغيله؟» اختر بطاقة أو جهاز Mac أو سعة بالـ GB. تعرض القائمة أفضل مستوى يتسع لكل نموذج.", "اضغط على نموذج أو افتح «هل يتسع هذا النموذج؟» لرؤية الأوزان وذاكرة KV المؤقتة والإضافي لأي مستوى.", "حدد طول السياق الذي تستخدمه فعلًا؛ فالسياق الطويل قد يحتاج إلى سعة كبيرة.", "يحفظ «نسخ الرابط» الإعدادات الحالية في العنوان."],
  ja: ["「何が動く？」でカード、Mac、または GB 数を選ぶと、各モデルで載る最も高いレベルが一覧に出ます。", "モデル名を押すか「このモデルは載る？」を開くと、各レベルの重み・KV キャッシュ・その他を確認できます。", "コンテキストは実際に使う長さに設定します。長いと数 GB 以上増えることがあります。", "「リンクをコピー」で現在の設定を含む URL をコピーします。"],
  id: ["Di “Model apa yang bisa saya jalankan?”, pilih kartu, Mac, atau jumlah GB. Daftar menampilkan tingkat terbaik yang muat untuk tiap model.", "Klik model atau buka “Apakah model ini muat?” untuk melihat bobot, cache KV, dan memori tambahan di tiap tingkat.", "Atur panjang konteks yang benar-benar Anda pakai; konteks panjang bisa butuh banyak GB.", "“Salin tautan” menyimpan pengaturan saat ini di alamat."],
};

// stepsFromHow: the steps are the existing "how" text split into sentences, so pages show them instead of that paragraph.
// about: extra "about" copy beyond the description shown in the hero (undefined when there is none).
// summary: the one-sentence description built from the tool's fields / modes.
// exampleOutput: what the starting example returns. startingRows: a calculator's default inputs and results.
export type Row = { label: string; value: string };
export type ToolContent = { steps: string[]; stepsFromHow: boolean; about?: string; summary?: string; example?: string; exampleOutput?: string; startingRows?: { inputs: Row[]; results: Row[] }; faq: { q: string; a: string }[]; related: Tool[] };

const sentences = (text: string) => text.split(/(?<=[.。])\s*/).map(s => s.trim()).filter(Boolean);


export function toolContent(tool: Tool, locale: Locale): ToolContent {
  const t = copy[locale], join = listJoin[locale];
  let steps: string[] = [], example: string | undefined, exampleOutput: string | undefined, summary: string | undefined, startingRows: ToolContent["startingRows"];
  const sum = summaries[locale];
  const calculator = tool.category === "finance" ? getCalculator(tool.kind) : undefined;
  if (calculator) {
    const s = calcSteps[locale];
    const rows = calculator.calculate(initialCalculatorValues(calculator));
    const results = rows.map(row => translateField(row.label, locale));
    const fields = calculator.fields.map(f => translateField(f.label, locale)).join(join);
    steps = [fill(s.fields, { fields }), fill(s.results, { results: results.join(join) })];
    summary = fill(sum.calc, { fields, results: results.join(join) });
    startingRows = { inputs: calculator.fields.map(f => ({ label: translateField(f.label, locale), value: String(f.defaultValue) })), results: rows.map(row => ({ label: translateField(row.label, locale), value: translateResultValue(row.value, locale) })) };
  } else if (tool.kind === "component-scanner") {
    steps = sentences(localizedHow(tool, locale));
  } else if (tool.kind === "qrcode") {
    const s = qrSteps[locale], l = qrLabels[locale];
    steps = [fill(s.content, { content: l.content }), fill(s.options, { options: [l.correction, l.size, l.margin, l.foreground, l.background].join(join) }), fill(s.download, { png: l.downloadPng, svg: l.downloadSvg })];
  } else if (tool.kind === "image-editor") {
    steps = ieSteps[locale].map(step => fill(step, ieLabels[locale].tabs));
  } else if (tool.kind === "llm-vram") {
    steps = vramSteps[locale];
  } else if (tool.kind === "worksheet") {
    const s = sheetSteps[locale];
    steps = [tool.slug === "name-tracing-generator" ? s.names : s.text, s.settings, s.print];
  } else if (tool.kind.startsWith("codex-")) {
    // Custom calculators with their own UI: the existing "how" paragraph is the guidance.
    steps = [];
  } else {
    const engine = getDeveloperEngine(tool.kind), s = devSteps[locale];
    example = engine?.example || devExamples[tool.kind] || undefined;
    const options = liveKinds.has(tool.kind) && !liveKeepsModes.has(tool.kind) ? undefined : engine?.options || devOptions[tool.kind];
    exampleOutput = sampleOutput(tool.kind, example);
    const short = (text: string) => text.length <= 60 && !text.includes("\n");
    summary = [options ? fill(sum.modes, { options: options.join(join) }) : "", example && exampleOutput && short(example) && short(exampleOutput) ? fill(sum.sample, { input: example, output: exampleOutput }) : ""].filter(Boolean).join(" ") || undefined;
    steps = [
      fill(s.input, { input: t.input }) + (example ? s.sample : ""),
      ...(options ? [fill(s.mode, { options: options.join(join) })] : []),
      // Reset restores the preloaded example; tools without one just clear the box. Live tools have neither button.
      ...(liveKinds.has(tool.kind) ? [liveStep[locale]] : dataLiveKinds.has(tool.kind) ? [dataLiveStep(tool.kind, locale)] : [fill(s.run, { run: t.run, output: t.output }), fill(example ? s.copy : s.copyOnly, { copy: t.copy, reset: t.reset })]),
    ];
  }
  const q = questions[locale], name = localizedName(tool, locale);
  // "About" copy that is the description again (alone or with the generic suffix) is not shown twice.
  const description = localizedDescription(tool, locale), fullAbout = locale === "en" ? tool.about : localizedAbout(tool, locale);
  const about = fullAbout.startsWith(description) ? undefined : fullAbout;
  // "What does it do?" is only asked when there is a specific answer: the tool's own about text,
  // a calculator's fields and results, or a developer tool's modes / sample result.
  const whatAnswer = about || (calculator ? summary : summary && `${description} ${summary}`);
  const faq = [
    ...(whatAnswer ? [{ q: fill(q.what, { name }), a: whatAnswer }] : []),
    // the worksheet pages answer this themselves, about names
    ...(tool.kind === "worksheet" ? [] : [{ q: q.upload, a: tool.kind === "component-scanner" ? scannerPrivacy[locale] : tool.kind === "image-editor" ? iePrivacy[locale] : t.privacyBody }]),
    ...(tool.category === "finance" ? [{ q: q.advice, a: t.note }] : []),
    ...(tool.category === "ai" ? [{ q: q.prices, a: t.timeSensitive }] : []),
  ];
  return { steps, stepsFromHow: ["component-scanner", "image-editor", "llm-vram", "worksheet"].includes(tool.kind), about, summary, example, exampleOutput, startingRows, faq, related: relatedTools(tool) };
}

// Hero paragraph under the H1: the localized intro when there is one, else the description.
export function heroText(tool: Tool, locale: Locale) {
  return localizedIntro(tool.slug, locale)?.intro ?? localizedDescription(tool, locale);
}

// Meta description: the localized one when there is one; otherwise the tool's own description,
// plus the specific summary sentence when there is room.
export function metaDescription(tool: Tool, locale: Locale) {
  const intro = localizedIntro(tool.slug, locale);
  if (intro) return intro.meta;
  const description = localizedDescription(tool, locale), { summary } = toolContent(tool, locale);
  // English tools without a summary fall back to the "about" line (description + where it runs).
  const longer = summary ? `${description} ${summary}` : locale === "en" && description.length < 70 ? tool.about : description;
  return longer.length <= 165 ? longer : description;
}
