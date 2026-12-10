import type { Locale } from "./i18n.ts";

// Labels added by the 2026-12 calculator polish (fields, results, chart/table/UI words).
// Order: zh, es, hi, ar, ja, id. English is the key itself.
const t: Record<string, [string, string, string, string, string, string]> = {
  // fields
  "One-time prepayment": ["一次性提前还款", "Pago anticipado único", "एकमुश्त पूर्व भुगतान", "سداد مبكر لمرة واحدة", "一括繰上げ返済額", "Pelunasan sekaligus"],
  "Rent growth %": ["租金年涨幅 %", "Aumento anual del alquiler %", "किराया वृद्धि %", "نمو الإيجار %", "家賃上昇率 %", "Kenaikan sewa %"],
  "Ownership costs % / year": ["持有成本 % / 年", "Costes de propiedad % / año", "स्वामित्व लागत % / वर्ष", "تكاليف الملكية % / سنة", "保有コスト % / 年", "Biaya kepemilikan % / tahun"],
  "Buying costs %": ["购房交易成本 %", "Costes de compra %", "खरीद लागत %", "تكاليف الشراء %", "購入諸費用 %", "Biaya pembelian %"],
  "Selling costs %": ["卖房交易成本 %", "Costes de venta %", "बिक्री लागत %", "تكاليف البيع %", "売却諸費用 %", "Biaya penjualan %"],
  "Vacancy %": ["空置率 %", "Vacancia %", "रिक्ति %", "نسبة الشغور %", "空室率 %", "Tingkat kekosongan %"],
  "Current age": ["当前年龄", "Edad actual", "वर्तमान आयु", "العمر الحالي", "現在の年齢", "Usia saat ini"],
  "Years remaining": ["剩余年限", "Años restantes", "शेष वर्ष", "السنوات المتبقية", "残り年数", "Sisa tahun"],
  "Monthly expense growth %": ["月支出增长率 %", "Crecimiento mensual de gastos %", "मासिक व्यय वृद्धि %", "نمو المصروفات الشهري %", "月間費用増加率 %", "Pertumbuhan biaya bulanan %"],
  "Fixed costs / month": ["每月固定成本", "Costes fijos / mes", "निश्चित लागत / माह", "التكاليف الثابتة / شهر", "固定費 / 月", "Biaya tetap / bulan"],
  "Target profit margin %": ["目标利润率 %", "Margen de beneficio objetivo %", "लक्षित लाभ मार्जिन %", "هامش الربح المستهدف %", "目標利益率 %", "Target margin laba %"],
  "Target margin %": ["目标毛利率 %", "Margen objetivo %", "लक्षित मार्जिन %", "الهامش المستهدف %", "目標粗利率 %", "Margin yang ditargetkan %"],
  "Income tax rate %": ["所得税率 %", "Tipo del impuesto sobre la renta %", "आयकर दर %", "معدل ضريبة الدخل %", "所得税率 %", "Tarif pajak penghasilan %"],
  "Project hours": ["项目工时", "Horas del proyecto", "परियोजना घंटे", "ساعات المشروع", "案件の時間数", "Jam proyek"],
  // results
  "Equal-principal first payment": ["等额本金首月还款", "Primera cuota (amortización constante)", "समान मूलधन: पहली किस्त", "الدفعة الأولى (أصل ثابت)", "元金均等：初回返済額", "Angsuran pertama (pokok tetap)"],
  "Equal-principal total interest": ["等额本金总利息", "Intereses totales (amortización constante)", "समान मूलधन: कुल ब्याज", "إجمالي الفائدة (أصل ثابت)", "元金均等：総利息", "Total bunga (pokok tetap)"],
  "Equity change": ["净值变化", "Cambio del patrimonio", "इक्विटी में बदलाव", "تغير حقوق الملكية", "自己資本の変化", "Perubahan ekuitas"],
  "First-year interest": ["首年利息", "Intereses del primer año", "पहले वर्ष का ब्याज", "فائدة السنة الأولى", "初年度の利息", "Bunga tahun pertama"],
  "Price growth to cover interest": ["覆盖利息所需房价涨幅", "Revalorización para cubrir intereses", "ब्याज चुकाने हेतु मूल्य वृद्धि", "نمو السعر لتغطية الفائدة", "利息を賄う値上がり率", "Kenaikan harga untuk menutup bunga"],
  "Net worth if you buy": ["买房的净资产", "Patrimonio si compras", "खरीदने पर निवल संपत्ति", "صافي الثروة عند الشراء", "購入した場合の純資産", "Kekayaan bersih jika membeli"],
  "Net worth if you rent": ["租房的净资产", "Patrimonio si alquilas", "किराये पर निवल संपत्ति", "صافي الثروة عند الإيجار", "賃貸の場合の純資産", "Kekayaan bersih jika menyewa"],
  "Better choice": ["更优选择", "Mejor opción", "बेहतर विकल्प", "الخيار الأفضل", "有利な選択", "Pilihan lebih baik"],
  "Break-even rent": ["盈亏平衡月租", "Alquiler de equilibrio", "ब्रेक-ईवन किराया", "إيجار التعادل", "損益分岐家賃", "Sewa impas"],
  "Net operating income": ["净营业收入", "Ingreso operativo neto", "शुद्ध परिचालन आय", "صافي الدخل التشغيلي", "営業純利益（NOI）", "Pendapatan operasional bersih"],
  "Cash-on-cash return": ["首付现金回报率", "Rentabilidad sobre efectivo", "कैश-ऑन-कैश रिटर्न", "العائد النقدي على النقد", "自己資金利回り", "Imbal hasil kas atas kas"],
  "FIRE age": ["达成 FIRE 的年龄", "Edad FIRE", "FIRE आयु", "عمر الاستقلال المالي", "FIRE 達成年齢", "Usia FIRE"],
  "Net worth if you prepay": ["提前还贷的净资产", "Patrimonio si amortizas", "पूर्व भुगतान पर निवल संपत्ति", "صافي الثروة عند السداد المبكر", "繰上げ返済した場合の純資産", "Kekayaan bersih jika melunasi"],
  "Net worth if you invest": ["拿去投资的净资产", "Patrimonio si inviertes", "निवेश करने पर निवल संपत्ति", "صافي الثروة عند الاستثمار", "投資した場合の純資産", "Kekayaan bersih jika berinvestasi"],
  "Default alive?": ["默认存活？", "¿Default alive?", "डिफ़ॉल्ट अलाइव?", "هل الشركة قابلة للبقاء؟", "デフォルト・アライブ？", "Bertahan tanpa dana baru?"],
  "Break-even month": ["盈亏平衡月", "Mes de equilibrio", "ब्रेक-ईवन माह", "شهر التعادل", "損益分岐月", "Bulan impas"],
  "Break-even orders / month": ["每月保本订单数", "Pedidos de equilibrio / mes", "ब्रेक-ईवन ऑर्डर / माह", "طلبات التعادل / شهر", "損益分岐注文数 / 月", "Pesanan impas / bulan"],
  "Break-even ACoS": ["盈亏平衡 ACoS", "ACoS de equilibrio", "ब्रेक-ईवन ACoS", "ACoS التعادل", "損益分岐 ACoS", "ACoS impas"],
  "Target ROAS": ["目标 ROAS", "ROAS objetivo", "लक्षित ROAS", "ROAS المستهدف", "目標 ROAS", "ROAS yang ditargetkan"],
  "New as % of original": ["新值占原值 %", "Nuevo como % del original", "नया मूल का %", "الجديد كنسبة من الأصلي", "元の値に対する割合", "Nilai baru sebagai % nilai awal"],
  "Change to go back": ["回到原值所需变化", "Cambio para volver", "वापस लौटने हेतु बदलाव", "التغير اللازم للعودة", "元に戻るための変化率", "Perubahan untuk kembali"],
  "Doubling time (years)": ["翻倍时间（年）", "Tiempo para duplicar (años)", "दोगुना होने का समय (वर्ष)", "مدة التضاعف (سنوات)", "倍になるまでの年数", "Waktu berlipat ganda (tahun)"],
  "Price for target margin": ["目标毛利率对应售价", "Precio para el margen objetivo", "लक्षित मार्जिन हेतु मूल्य", "السعر للهامش المستهدف", "目標粗利率の販売価格", "Harga untuk target margin"],
  "Markup for target margin": ["目标毛利率对应加价率", "Recargo para el margen objetivo", "लक्षित मार्जिन हेतु मार्कअप", "الزيادة للهامش المستهدف", "目標粗利率のマークアップ", "Markup untuk target margin"],
  "Project quote": ["项目报价", "Presupuesto del proyecto", "परियोजना कोटेशन", "عرض سعر المشروع", "案件の見積額", "Penawaran proyek"],
  // result values
  "Default alive": ["默认存活", "Default alive (sobrevive)", "डिफ़ॉल्ट अलाइव", "قابلة للبقاء", "デフォルト・アライブ", "Default alive (bertahan)"],
  "Default dead": ["默认死亡", "Default dead (sin caja)", "डिफ़ॉल्ट डेड", "غير قابلة للبقاء", "デフォルト・デッド", "Default dead (kehabisan kas)"],
  "100+ years": ["100 年以上", "Más de 100 años", "100+ वर्ष", "أكثر من 100 سنة", "100年以上", "100+ tahun"],
  // chart, table and split labels
  Year: ["年", "Año", "वर्ष", "السنة", "年", "Tahun"],
  Month: ["月", "Mes", "माह", "الشهر", "月", "Bulan"],
  Age: ["年龄", "Edad", "आयु", "العمر", "年齢", "Usia"],
  "Price change %": ["房价变化 %", "Cambio de precio %", "मूल्य परिवर्तन %", "تغير السعر %", "価格変化 %", "Perubahan harga %"],
  Balance: ["剩余本金", "Saldo", "शेष राशि", "الرصيد", "残高", "Saldo"],
  "Principal paid": ["已还本金", "Capital pagado", "चुकाया मूलधन", "الأصل المسدد", "返済済み元金", "Pokok terbayar"],
  "Interest paid": ["已付利息", "Intereses pagados", "चुकाया ब्याज", "الفائدة المدفوعة", "支払済み利息", "Bunga terbayar"],
  Payment: ["还款额", "Pago", "भुगतान", "الدفعة", "返済額", "Pembayaran"],
  Principal: ["本金", "Capital", "मूलधन", "الأصل", "元金", "Pokok"],
  Interest: ["利息", "Intereses", "ब्याज", "الفائدة", "利息", "Bunga"],
  "Your equity": ["你的净值", "Tu patrimonio", "आपकी इक्विटी", "حقوق ملكيتك", "あなたの自己資本", "Ekuitas Anda"],
  "Original schedule": ["原还款计划", "Plan original", "मूल अनुसूची", "الجدول الأصلي", "当初の返済計画", "Jadwal awal"],
  "With prepayment": ["提前还款后", "Con pago anticipado", "पूर्व भुगतान के साथ", "مع السداد المبكر", "繰上げ返済後", "Dengan pelunasan dipercepat"],
  Vacancy: ["空置损失", "Vacancia", "रिक्ति", "الشغور", "空室損失", "Kekosongan"],
  Mortgage: ["房贷", "Hipoteca", "बंधक", "الرهن العقاري", "ローン返済", "KPR"],
  Portfolio: ["投资组合", "Cartera", "पोर्टफोलियो", "المحفظة", "ポートフォリオ", "Portofolio"],
  Prepay: ["提前还贷", "Amortizar", "पूर्व भुगतान", "السداد المبكر", "繰上げ返済", "Lunasi lebih awal"],
  Cash: ["现金", "Caja", "नकद", "النقد", "現金", "Kas"],
  Fees: ["手续费", "Comisiones", "शुल्क", "الرسوم", "手数料", "Biaya"],
  Value: ["价值", "Valor", "मूल्य", "القيمة", "価値", "Nilai"],
  // UI
  Currency: ["货币", "Moneda", "मुद्रा", "العملة", "通貨", "Mata uang"],
  "No symbol": ["不显示符号", "Sin símbolo", "कोई चिह्न नहीं", "بدون رمز", "記号なし", "Tanpa simbol"],
  "More assumptions": ["更多假设", "Más supuestos", "अधिक मान्यताएँ", "افتراضات إضافية", "詳細な前提", "Asumsi lainnya"],
  "Year-by-year table": ["逐年明细表", "Tabla año por año", "वर्ष-दर-वर्ष तालिका", "جدول سنة بسنة", "年ごとの表", "Tabel per tahun"],
  "Common rates": ["常用税率", "Tipos habituales", "सामान्य दरें", "معدلات شائعة", "主な税率", "Tarif umum"],
  Breakdown: ["构成", "Desglose", "विवरण", "التفصيل", "内訳", "Rincian"],
};
const order: Exclude<Locale, "en">[] = ["zh", "es", "hi", "ar", "ja", "id"];

export function financeLabel(label: string, locale: Locale) {
  if (locale === "en") return undefined;
  return t[label]?.[order.indexOf(locale)];
}
