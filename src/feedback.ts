import type { Locale } from "./i18n";
/** The shared feedback panel (integ-life/integ-feedback docs/widget.md): private, goes to the owner. Fetched on the first press. */
type Api = { open(options: { item: string; lang: string }): Promise<boolean> };
const ready = () => (window as unknown as { IntegFeedback?: Api }).IntegFeedback;
let loading: Promise<void> | undefined;
const load = () => loading ??= new Promise<void>((resolve, reject) => {
  const script = document.createElement("script");
  script.src = "https://discuss.integ.life/v1/embed.js";
  script.dataset.placement = "manual";
  script.onload = () => resolve();
  script.onerror = () => { script.remove(); loading = undefined; reject(new Error("feedback")); };
  document.head.append(script);
});
/** Rejects when the panel cannot be loaded. */
export async function openFeedback(item: string, lang: Locale): Promise<void> {
  if (!ready()) await load();
  await ready()!.open({ item, lang });
}
export const feedbackText: Record<Locale, { button: string; ask: string; failed: string }> = {
  en: { button: "Feedback", ask: "Something not working, or missing a feature?", failed: "Could not open. Try again" },
  zh: { button: "反馈", ask: "哪里不好用，或缺什么功能？", failed: "没打开，再试一次" },
  es: { button: "Comentarios", ask: "¿Algo no funciona o falta alguna función?", failed: "No se pudo abrir. Reintentar" },
  hi: { button: "प्रतिक्रिया", ask: "कुछ ठीक से काम नहीं कर रहा, या कोई सुविधा चाहिए?", failed: "नहीं खुला, फिर कोशिश करें" },
  ar: { button: "ملاحظات", ask: "هل هناك شيء لا يعمل، أو ميزة تنقصك؟", failed: "تعذّر الفتح، أعد المحاولة" },
  ja: { button: "フィードバック", ask: "使いにくい点や、足りない機能はありますか？", failed: "開けませんでした。もう一度" },
  id: { button: "Masukan", ask: "Ada yang tidak berfungsi, atau fitur yang kurang?", failed: "Gagal dibuka. Coba lagi" },
};
