import type { Locale } from "../i18n.ts";

/** Tool kinds with a live devkit UI (results update as you type, no Run button). Keep in sync with polishedTools in ./index.tsx. */
export const liveKinds = new Set(["base64", "base32", "binarytext", "datauri", "url", "querystring", "jwt", "hash", "uuid", "password", "timestamp", "timezone", "cron", "curl", "headers", "httpstatus", "mime", "useragent", "numberbase", "subnet", "chmod", "color", "pxrem", "downloadtime"]);

/** Live tools whose encode/decode selector still matches the engine's option list; the others no longer show those options as modes. */
export const liveKeepsModes = new Set(["base64", "base32", "binarytext"]);

/** Replaces the "press Run" step on the static page for live tools. */
export const liveStep: Record<Locale, string> = {
  en: "The result updates as you type; use the copy buttons next to each value.",
  zh: "结果随输入实时更新，可用每个结果旁的复制按钮复制。",
  es: "El resultado se actualiza mientras escribes; usa los botones de copiar junto a cada valor.",
  hi: "टाइप करते ही नतीजा अपडेट होता है; हर मान के पास कॉपी बटन है।",
  ar: "تتحدث النتيجة أثناء الكتابة؛ استخدم أزرار النسخ بجانب كل قيمة.",
  ja: "入力に合わせて結果が更新されます。各値の横のコピーボタンを使えます。",
  id: "Hasil diperbarui saat Anda mengetik; gunakan tombol salin di samping setiap nilai.",
};
