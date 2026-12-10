// Image editor UI strings for es, hi, ar, ja and id (AI translations of the English in labels.ts,
// 2026-12-10). A missing key falls back to English.
import type { IeLabels } from "./labels.ts";

type T = Partial<IeLabels>;

export const es: T = {
  privacy: "Tu imagen nunca se sube",
  dropTitle: "Suelta una imagen aquí", choose: "Elegir imagen", pasteHint: "o pégala con Ctrl/⌘ + V", formats: "PNG, JPEG, WebP, GIF, SVG, AVIF", trySample: "¿No tienes una imagen a mano? Prueba", sampleLandscape: "una foto", sampleLogo: "un logo transparente",
  loading: "Abriendo…", replace: "Abrir otra", dropToReplace: "Suelta para reemplazar la imagen",
  errHeic: "Este navegador no puede abrir fotos HEIC (Safari sí). En iPhone, comparte la foto como JPEG o elige Ajustes › Cámara › Formatos › Más compatible.", errDecode: "No se pudo leer este archivo como imagen. Prueba con PNG, JPEG, WebP, GIF, SVG o AVIF.", errType: "Eso no es un archivo de imagen.", reducedNote: "Imagen muy grande: se redujo a {size} para no superar el límite de lienzo de este navegador.",
  tabs: { crop: "Recortar", adjust: "Ajustes", resize: "Tamaño", background: "Fondo", export: "Exportar" },
  undo: "Deshacer", redo: "Rehacer", reset: "Empezar de nuevo", compare: "Comparar", holdCompare: "Mantén pulsado para ver el original", before: "Original",
  aspect: "Proporción", free: "Libre", original: "Original", social: "Tamaños para redes sociales", socialNames: { "ig-square": "Publicación cuadrada", "ig-portrait": "Publicación vertical", story: "Historia / Reel", link: "Vista previa de enlace", header: "Cabecera de X / Twitter" },
  rotateFlip: "Girar y voltear", rotateLeft: "Girar a la izquierda", rotateRight: "Girar a la derecha", flipH: "Voltear horizontalmente", flipV: "Voltear verticalmente",
  cropSize: "Recorte", resetCrop: "Restablecer recorte", cropHint: "Arrastra el recuadro o sus tiradores. Arrastra fuera del recuadro para dibujar uno nuevo. Las flechas lo mueven (Mayús = 10×).", cropHintTouch: "Arrastra el recuadro o sus esquinas. Arrastra fuera del recuadro para dibujar uno nuevo.",
  brightness: "Brillo", contrast: "Contraste", saturation: "Saturación", grayscale: "Blanco y negro", resetAdjust: "Restablecer ajustes", adjustHint: "Doble clic en un control para restablecerlo.",
  pixels: "Píxeles", percent: "Porcentaje", width: "Ancho", height: "Alto", lockRatio: "Mantener proporción", unlockRatio: "Proporción desbloqueada", result: "Tamaño de salida", upscaleNote: "Más grande que el recorte: ampliar no añade detalle.", socialSizeNote: "Fijado por el tamaño de red social. Cámbialo aquí para usar un tamaño propio.",
  bgColor: "Color de fondo", transparent: "Transparente", custom: "Color personalizado", padTo: "Ampliar lienzo a", none: "Ninguno", margin: "Margen", corners: "Esquinas redondeadas", cornersHint: "Al 100 % en una imagen cuadrada se obtiene un círculo.", transparentPadNote: "En PNG y WebP, el espacio añadido y las esquinas redondeadas quedan transparentes. Elige un color para rellenarlos.",
  format: "Formato", quality: "Calidad", lossless: "PNG no tiene pérdida: no hay ajuste de calidad.", jpegFlatten: "JPEG no admite transparencia: las zonas transparentes quedan en blanco. Elige un color de fondo para usar otro.", metaRemoved: "EXIF eliminado: el modelo de cámara, la fecha y otros metadatos no están en la exportación.", gpsRemoved: "Esta foto contiene una ubicación GPS. Se elimina al exportar.", noMeta: "Las exportaciones nunca contienen metadatos (EXIF, ubicación).", limitNote: "Salida reducida a {size}, la imagen más grande que este navegador puede exportar.", noWebp: "Este navegador no puede guardar WebP.",
  sizeOriginal: "Original", sizeExport: "Exportación", estimating: "Calculando…", download: "Descargar", copyImage: "Copiar imagen", copied: "Copiada", copyFailed: "El navegador bloqueó la copia. Usa Descargar.", fileName: "Nombre de archivo",
  shortcuts: "⌘/Ctrl+Z deshacer · ⇧+⌘/Ctrl+Z rehacer · R girar · mantén \\ para comparar · ⌘/Ctrl+S descargar",
};

export const hi: T = {
  privacy: "आपकी इमेज कभी अपलोड नहीं होती",
  dropTitle: "इमेज यहाँ छोड़ें", choose: "इमेज चुनें", pasteHint: "या Ctrl/⌘ + V से पेस्ट करें", formats: "PNG, JPEG, WebP, GIF, SVG, AVIF", trySample: "पास में इमेज नहीं है? आज़माएँ", sampleLandscape: "एक फ़ोटो", sampleLogo: "एक पारदर्शी लोगो",
  loading: "खुल रहा है…", replace: "दूसरी खोलें", dropToReplace: "इमेज बदलने के लिए छोड़ें",
  errHeic: "यह ब्राउज़र HEIC फ़ोटो नहीं खोल सकता (Safari खोल सकता है)। iPhone पर फ़ोटो को JPEG के रूप में शेयर करें, या Settings › Camera › Formats › Most Compatible चुनें।", errDecode: "यह फ़ाइल इमेज के रूप में नहीं पढ़ी जा सकी। PNG, JPEG, WebP, GIF, SVG या AVIF आज़माएँ।", errType: "यह इमेज फ़ाइल नहीं है।", reducedNote: "बहुत बड़ी इमेज: इस ब्राउज़र की कैनवस सीमा में रहने के लिए {size} तक छोटी की गई।",
  tabs: { crop: "क्रॉप", adjust: "रंग", resize: "साइज़", background: "बैकग्राउंड", export: "एक्सपोर्ट" },
  undo: "पूर्ववत करें", redo: "फिर से करें", reset: "फिर से शुरू करें", compare: "तुलना", holdCompare: "मूल इमेज देखने के लिए दबाए रखें", before: "मूल",
  aspect: "आस्पेक्ट रेशियो", free: "मुक्त", original: "मूल", social: "सोशल मीडिया साइज़", socialNames: { "ig-square": "स्क्वेयर पोस्ट", "ig-portrait": "पोर्ट्रेट पोस्ट", story: "स्टोरी / रील", link: "लिंक प्रीव्यू", header: "X / Twitter हेडर" },
  rotateFlip: "घुमाएँ और पलटें", rotateLeft: "बाएँ घुमाएँ", rotateRight: "दाएँ घुमाएँ", flipH: "क्षैतिज पलटें", flipV: "लंबवत पलटें",
  cropSize: "क्रॉप", resetCrop: "क्रॉप रीसेट करें", cropHint: "बॉक्स या उसके हैंडल खींचें। नया बॉक्स बनाने के लिए बॉक्स के बाहर खींचें। एरो कुंजियाँ उसे खिसकाती हैं (Shift = 10×)।", cropHintTouch: "बॉक्स या उसके कोने खींचें। नया बॉक्स बनाने के लिए बॉक्स के बाहर खींचें।",
  brightness: "चमक", contrast: "कंट्रास्ट", saturation: "सैचुरेशन", grayscale: "ब्लैक एंड व्हाइट", resetAdjust: "रंग रीसेट करें", adjustHint: "स्लाइडर रीसेट करने के लिए डबल-क्लिक करें।",
  pixels: "पिक्सेल", percent: "प्रतिशत", width: "चौड़ाई", height: "ऊँचाई", lockRatio: "अनुपात बनाए रखें", unlockRatio: "अनुपात अनलॉक", result: "आउटपुट साइज़", upscaleNote: "क्रॉप से बड़ा: बड़ा करने से डिटेल नहीं बढ़ती।", socialSizeNote: "सोशल साइज़ प्रीसेट से तय है। अपना साइज़ इस्तेमाल करने के लिए यहाँ बदलें।",
  bgColor: "बैकग्राउंड रंग", transparent: "पारदर्शी", custom: "कस्टम रंग", padTo: "कैनवस को बढ़ाएँ", none: "कोई नहीं", margin: "पैडिंग", corners: "गोल कोने", cornersHint: "स्क्वेयर इमेज पर 100% से गोला बनता है।", transparentPadNote: "PNG और WebP में जोड़ी गई जगह और गोल कोने पारदर्शी रहते हैं। उन्हें भरने के लिए कोई रंग चुनें।",
  format: "फ़ॉर्मैट", quality: "क्वालिटी", lossless: "PNG लॉसलेस है: इसमें क्वालिटी सेटिंग नहीं होती।", jpegFlatten: "JPEG में पारदर्शिता नहीं होती: पारदर्शी हिस्से सफ़ेद हो जाते हैं। दूसरा रंग चाहिए तो बैकग्राउंड रंग चुनें।", metaRemoved: "EXIF हटाया गया: कैमरा मॉडल, तारीख और अन्य मेटाडेटा एक्सपोर्ट में नहीं हैं।", gpsRemoved: "इस फ़ोटो में GPS लोकेशन है। एक्सपोर्ट में इसे हटा दिया जाता है।", noMeta: "एक्सपोर्ट में कभी मेटाडेटा (EXIF, लोकेशन) नहीं होता।", limitNote: "आउटपुट {size} तक छोटा किया गया, जो इस ब्राउज़र की सबसे बड़ी एक्सपोर्ट सीमा है।", noWebp: "यह ब्राउज़र WebP सेव नहीं कर सकता।",
  sizeOriginal: "मूल", sizeExport: "एक्सपोर्ट", estimating: "गणना हो रही है…", download: "डाउनलोड", copyImage: "इमेज कॉपी करें", copied: "कॉपी हुई", copyFailed: "ब्राउज़र ने कॉपी रोक दी। डाउनलोड का उपयोग करें।", fileName: "फ़ाइल नाम",
  shortcuts: "⌘/Ctrl+Z पूर्ववत · ⇧+⌘/Ctrl+Z फिर से · R घुमाएँ · तुलना के लिए \\ दबाए रखें · ⌘/Ctrl+S डाउनलोड",
};

export const ar: T = {
  privacy: "لا تُرفع صورتك أبدًا",
  dropTitle: "أفلت صورة هنا", choose: "اختر صورة", pasteHint: "أو الصقها بـ Ctrl/⌘ + V", formats: "PNG وJPEG وWebP وGIF وSVG وAVIF", trySample: "لا توجد صورة لديك؟ جرّب", sampleLandscape: "صورة فوتوغرافية", sampleLogo: "شعارًا شفافًا",
  loading: "جارٍ الفتح…", replace: "فتح صورة أخرى", dropToReplace: "أفلت لاستبدال الصورة",
  errHeic: "لا يستطيع هذا المتصفح فتح صور HEIC (يستطيع Safari ذلك). على iPhone، شارك الصورة بصيغة JPEG أو اختر الإعدادات › الكاميرا › الصيغ › الأكثر توافقًا.", errDecode: "تعذّرت قراءة هذا الملف كصورة. جرّب PNG أو JPEG أو WebP أو GIF أو SVG أو AVIF.", errType: "هذا ليس ملف صورة.", reducedNote: "صورة كبيرة جدًا: صُغّرت إلى {size} لتبقى ضمن حدّ لوحة الرسم في هذا المتصفح.",
  tabs: { crop: "قص", adjust: "ألوان", resize: "الحجم", background: "الخلفية", export: "تصدير" },
  undo: "تراجع", redo: "إعادة", reset: "البدء من جديد", compare: "مقارنة", holdCompare: "اضغط مطولًا لرؤية الأصل", before: "الأصل",
  aspect: "نسبة الأبعاد", free: "حرة", original: "الأصلية", social: "مقاسات وسائل التواصل", socialNames: { "ig-square": "منشور مربع", "ig-portrait": "منشور عمودي", story: "قصة / ريل", link: "معاينة الرابط", header: "غلاف X / Twitter" },
  rotateFlip: "تدوير وقلب", rotateLeft: "تدوير لليسار", rotateRight: "تدوير لليمين", flipH: "قلب أفقي", flipV: "قلب رأسي",
  cropSize: "القص", resetCrop: "إعادة ضبط القص", cropHint: "اسحب الإطار أو مقابضه. اسحب خارج الإطار لرسم إطار جديد. مفاتيح الأسهم تحرّكه (Shift = ‎10×).", cropHintTouch: "اسحب الإطار أو زواياه. اسحب خارج الإطار لرسم إطار جديد.",
  brightness: "السطوع", contrast: "التباين", saturation: "التشبّع", grayscale: "أبيض وأسود", resetAdjust: "إعادة ضبط الألوان", adjustHint: "انقر مرتين على شريط التمرير لإعادة ضبطه.",
  pixels: "بكسل", percent: "نسبة مئوية", width: "العرض", height: "الارتفاع", lockRatio: "الحفاظ على النسبة", unlockRatio: "النسبة غير مقفلة", result: "حجم الناتج", upscaleNote: "أكبر من منطقة القص: التكبير لا يضيف تفاصيل.", socialSizeNote: "يحدّده مقاس وسائل التواصل. غيّره هنا لاستخدام مقاس مخصص.",
  bgColor: "لون الخلفية", transparent: "شفافة", custom: "لون مخصص", padTo: "توسيع اللوحة إلى", none: "بدون", margin: "الهامش", corners: "زوايا مستديرة", cornersHint: "‏100٪ على صورة مربعة تعطي دائرة.", transparentPadNote: "في PNG وWebP تبقى المساحة المضافة والزوايا المستديرة شفافة. اختر لونًا لملئها.",
  format: "الصيغة", quality: "الجودة", lossless: "PNG بلا فقدان: لا يوجد إعداد للجودة.", jpegFlatten: "لا يدعم JPEG الشفافية: تصبح المناطق الشفافة بيضاء. اختر لون خلفية لاستخدام لون آخر.", metaRemoved: "أُزيلت بيانات EXIF: طراز الكاميرا والتاريخ وغيرها من البيانات الوصفية ليست في الملف المصدَّر.", gpsRemoved: "تحتوي هذه الصورة على موقع GPS، ويُزال عند التصدير.", noMeta: "لا تحتوي الملفات المصدَّرة على بيانات وصفية أبدًا (EXIF، الموقع).", limitNote: "صُغّر الناتج إلى {size}، وهو أكبر حجم يستطيع هذا المتصفح تصديره.", noWebp: "لا يستطيع هذا المتصفح حفظ WebP.",
  sizeOriginal: "الأصل", sizeExport: "التصدير", estimating: "جارٍ الحساب…", download: "تنزيل", copyImage: "نسخ الصورة", copied: "تم النسخ", copyFailed: "منع المتصفح النسخ. استخدم التنزيل بدلًا منه.", fileName: "اسم الملف",
  shortcuts: "⌘/Ctrl+Z تراجع · ⇧+⌘/Ctrl+Z إعادة · R تدوير · اضغط مطولًا على \\ للمقارنة · ⌘/Ctrl+S تنزيل",
};

export const ja: T = {
  privacy: "画像はアップロードされません",
  dropTitle: "ここに画像をドロップ", choose: "画像を選択", pasteHint: "Ctrl/⌘ + V で貼り付けも可能", formats: "PNG・JPEG・WebP・GIF・SVG・AVIF", trySample: "手元に画像がなければ", sampleLandscape: "写真", sampleLogo: "透過ロゴ",
  loading: "読み込み中…", replace: "別の画像", dropToReplace: "ドロップして画像を置き換え",
  errHeic: "このブラウザは HEIC 写真を開けません（Safari は開けます）。iPhone では写真を JPEG で共有するか、設定 › カメラ › フォーマット で「互換性優先」を選んでください。", errDecode: "このファイルを画像として読み込めませんでした。PNG・JPEG・WebP・GIF・SVG・AVIF をお試しください。", errType: "画像ファイルではありません。", reducedNote: "画像が大きすぎるため、このブラウザのキャンバス上限内に収まるよう {size} に縮小しました。",
  tabs: { crop: "切り抜き", adjust: "色調整", resize: "サイズ", background: "背景", export: "書き出し" },
  undo: "元に戻す", redo: "やり直し", reset: "最初から", compare: "比較", holdCompare: "押している間は元画像を表示", before: "元画像",
  aspect: "縦横比", free: "自由", original: "元の比率", social: "SNS 向けサイズ", socialNames: { "ig-square": "正方形の投稿", "ig-portrait": "縦長の投稿", story: "ストーリー / リール", link: "リンクプレビュー", header: "X / Twitter ヘッダー" },
  rotateFlip: "回転と反転", rotateLeft: "左に回転", rotateRight: "右に回転", flipH: "左右反転", flipV: "上下反転",
  cropSize: "切り抜き", resetCrop: "切り抜きをリセット", cropHint: "枠やハンドルをドラッグして調整。枠の外をドラッグすると新しい枠を描けます。矢印キーで移動（Shift で 10 倍）。", cropHintTouch: "枠や四隅をドラッグして調整。枠の外をドラッグすると新しい枠を描けます。",
  brightness: "明るさ", contrast: "コントラスト", saturation: "彩度", grayscale: "白黒", resetAdjust: "色調整をリセット", adjustHint: "スライダーをダブルクリックでリセット。",
  pixels: "ピクセル", percent: "パーセント", width: "幅", height: "高さ", lockRatio: "縦横比を固定", unlockRatio: "縦横比の固定を解除中", result: "出力サイズ", upscaleNote: "切り抜き範囲より大きいサイズです。拡大しても細部は増えません。", socialSizeNote: "SNS 向けサイズで固定されています。ここで変更すると任意のサイズにできます。",
  bgColor: "背景色", transparent: "透明", custom: "カスタム色", padTo: "キャンバスを拡張", none: "なし", margin: "余白", corners: "角丸", cornersHint: "正方形の画像で 100% にすると円になります。", transparentPadNote: "PNG と WebP では、追加した余白と角丸の外側は透明になります。色を選ぶと塗りつぶせます。",
  format: "形式", quality: "画質", lossless: "PNG は可逆圧縮のため、画質設定はありません。", jpegFlatten: "JPEG は透明に対応していないため、透明部分は白になります。別の色にするには背景色を選んでください。", metaRemoved: "EXIF を削除：カメラ機種や撮影日時などのメタデータは書き出しに含まれません。", gpsRemoved: "この写真には GPS 位置情報が含まれています。書き出し時に削除されます。", noMeta: "書き出したファイルにメタデータ（EXIF・位置情報）は含まれません。", limitNote: "出力を {size} に縮小しました。このブラウザで書き出せる最大サイズです。", noWebp: "このブラウザは WebP を保存できません。",
  sizeOriginal: "元画像", sizeExport: "書き出し", estimating: "計算中…", download: "ダウンロード", copyImage: "画像をコピー", copied: "コピーしました", copyFailed: "ブラウザがコピーをブロックしました。ダウンロードをご利用ください。", fileName: "ファイル名",
  shortcuts: "⌘/Ctrl+Z 元に戻す · ⇧+⌘/Ctrl+Z やり直し · R 回転 · \\ 長押しで比較 · ⌘/Ctrl+S ダウンロード",
};

export const id: T = {
  privacy: "Gambar Anda tidak pernah diunggah",
  dropTitle: "Letakkan gambar di sini", choose: "Pilih gambar", pasteHint: "atau tempel dengan Ctrl/⌘ + V", formats: "PNG, JPEG, WebP, GIF, SVG, AVIF", trySample: "Tidak ada gambar? Coba", sampleLandscape: "sebuah foto", sampleLogo: "logo transparan",
  loading: "Membuka…", replace: "Buka gambar lain", dropToReplace: "Lepaskan untuk mengganti gambar",
  errHeic: "Browser ini tidak bisa membuka foto HEIC (Safari bisa). Di iPhone, bagikan foto sebagai JPEG, atau pilih Pengaturan › Kamera › Format › Paling Kompatibel.", errDecode: "File ini tidak bisa dibaca sebagai gambar. Coba PNG, JPEG, WebP, GIF, SVG, atau AVIF.", errType: "Itu bukan file gambar.", reducedNote: "Gambar sangat besar: diperkecil menjadi {size} agar tetap dalam batas kanvas browser ini.",
  tabs: { crop: "Potong", adjust: "Warna", resize: "Ukuran", background: "Latar", export: "Ekspor" },
  undo: "Urungkan", redo: "Ulangi", reset: "Mulai lagi", compare: "Bandingkan", holdCompare: "Tahan untuk melihat aslinya", before: "Asli",
  aspect: "Rasio aspek", free: "Bebas", original: "Asli", social: "Ukuran media sosial", socialNames: { "ig-square": "Postingan persegi", "ig-portrait": "Postingan potret", story: "Story / Reel", link: "Pratinjau tautan", header: "Header X / Twitter" },
  rotateFlip: "Putar & balik", rotateLeft: "Putar ke kiri", rotateRight: "Putar ke kanan", flipH: "Balik horizontal", flipV: "Balik vertikal",
  cropSize: "Potongan", resetCrop: "Atur ulang potongan", cropHint: "Seret kotak atau pegangannya. Seret di luar kotak untuk menggambar kotak baru. Tombol panah memindahkannya (Shift = 10×).", cropHintTouch: "Seret kotak atau sudutnya. Seret di luar kotak untuk menggambar kotak baru.",
  brightness: "Kecerahan", contrast: "Kontras", saturation: "Saturasi", grayscale: "Hitam putih", resetAdjust: "Atur ulang warna", adjustHint: "Klik dua kali penggeser untuk mengatur ulang.",
  pixels: "Piksel", percent: "Persen", width: "Lebar", height: "Tinggi", lockRatio: "Pertahankan rasio", unlockRatio: "Rasio tidak terkunci", result: "Ukuran hasil", upscaleNote: "Lebih besar dari potongan: memperbesar tidak menambah detail.", socialSizeNote: "Ditentukan oleh preset ukuran media sosial. Ubah di sini untuk memakai ukuran sendiri.",
  bgColor: "Warna latar", transparent: "Transparan", custom: "Warna kustom", padTo: "Perluas kanvas ke", none: "Tidak ada", margin: "Padding", corners: "Sudut membulat", cornersHint: "100% pada gambar persegi menghasilkan lingkaran.", transparentPadNote: "Di PNG dan WebP, ruang tambahan dan sudut membulat tetap transparan. Pilih warna untuk mengisinya.",
  format: "Format", quality: "Kualitas", lossless: "PNG bersifat lossless: tidak ada pengaturan kualitas.", jpegFlatten: "JPEG tidak mendukung transparansi: area transparan menjadi putih. Pilih warna latar untuk memakai warna lain.", metaRemoved: "EXIF dihapus: model kamera, tanggal, dan metadata lain tidak ada di hasil ekspor.", gpsRemoved: "Foto ini berisi lokasi GPS. Lokasi dihapus dari hasil ekspor.", noMeta: "Hasil ekspor tidak pernah berisi metadata (EXIF, lokasi).", limitNote: "Hasil diperkecil menjadi {size}, gambar terbesar yang bisa diekspor browser ini.", noWebp: "Browser ini tidak bisa menyimpan WebP.",
  sizeOriginal: "Asli", sizeExport: "Ekspor", estimating: "Menghitung…", download: "Unduh", copyImage: "Salin gambar", copied: "Tersalin", copyFailed: "Browser memblokir penyalinan. Gunakan Unduh.", fileName: "Nama file",
  shortcuts: "⌘/Ctrl+Z urungkan · ⇧+⌘/Ctrl+Z ulangi · R putar · tahan \\ untuk membandingkan · ⌘/Ctrl+S unduh",
};
