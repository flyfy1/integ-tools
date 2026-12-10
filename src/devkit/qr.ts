/** QR payload templates in the formats phone cameras recognise (Wi-Fi, mailto, tel, SMS, vCard). */
export type QrKind = "text" | "wifi" | "email" | "phone" | "sms";
export type QrFields = { text: string; ssid: string; password: string; security: "WPA" | "WEP" | "nopass"; hidden: boolean; email: string; subject: string; body: string; phone: string; message: string };
export const emptyQrFields: QrFields = { text: "", ssid: "", password: "", security: "WPA", hidden: false, email: "", subject: "", body: "", phone: "", message: "" };

/** Escapes \ ; , : " for the WIFI: format (ZXing convention used by iOS and Android cameras). */
const wifiEscape = (value: string) => value.replace(/([\\;,:"])/g, "\\$1");

export function qrPayload(kind: QrKind, f: QrFields): string {
  switch (kind) {
    case "wifi":
      if (!f.ssid) return "";
      return `WIFI:T:${f.security};S:${wifiEscape(f.ssid)};${f.security === "nopass" ? "" : `P:${wifiEscape(f.password)};`}${f.hidden ? "H:true;" : ""};`;
    case "email": {
      if (!f.email) return "";
      const query = [f.subject && `subject=${encodeURIComponent(f.subject)}`, f.body && `body=${encodeURIComponent(f.body)}`].filter(Boolean).join("&");
      return `mailto:${f.email.trim()}${query ? `?${query}` : ""}`;
    }
    case "phone": return f.phone ? `tel:${f.phone.replace(/[^\d+*#]/g, "")}` : "";
    case "sms": return f.phone ? `SMSTO:${f.phone.replace(/[^\d+*#]/g, "")}:${f.message}` : "";
    default: return f.text;
  }
}
