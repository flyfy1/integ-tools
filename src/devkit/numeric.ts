/** Number bases, IPv4 subnets, chmod modes, colour contrast, px/rem and download time. Pure functions. */

// ---------- number bases ----------
/** Parses an integer; 0x / 0b / 0o prefixes override the given base. Underscores, spaces and commas are ignored. */
export function parseInteger(input: string, base: number): { value: bigint; base: number } {
  let text = input.trim().replace(/[_\s,']/g, "").toLowerCase();
  if (!text) throw new Error("Enter a number.");
  const negative = text.startsWith("-"); if (negative) text = text.slice(1);
  const prefix = text.match(/^0([xbo])/);
  if (prefix) { base = { x: 16, b: 2, o: 8 }[prefix[1] as "x" | "b" | "o"]; text = text.slice(2); }
  if (!text) throw new Error("Enter digits after the prefix.");
  let value = 0n;
  for (const char of text) {
    const digit = parseInt(char, 36);
    if (Number.isNaN(digit) || digit >= base) throw new Error(`“${char}” is not a valid base-${base} digit.`);
    value = value * BigInt(base) + BigInt(digit);
  }
  return { value: negative ? -value : value, base };
}
/** Groups digits from the right (bits in 4s, decimal in 3s). */
export const groupDigits = (digits: string, size: number, sep = " ") => {
  const negative = digits.startsWith("-"), body = negative ? digits.slice(1) : digits;
  const groups: string[] = [];
  for (let end = body.length; end > 0; end -= size) groups.unshift(body.slice(Math.max(0, end - size), end));
  return (negative ? "-" : "") + groups.join(sep);
};
/** Two's-complement representation of a negative number at the smallest standard width that fits. */
export function twosComplement(value: bigint): { bits: number; hex: string; binary: string } | null {
  if (value >= 0n) return null;
  const bits = [8, 16, 32, 64, 128].find(b => value >= -(1n << BigInt(b - 1)));
  if (!bits) return null;
  const unsigned = (1n << BigInt(bits)) + value;
  return { bits, hex: unsigned.toString(16).toUpperCase().padStart(bits / 4, "0"), binary: unsigned.toString(2).padStart(bits, "0") };
}

// ---------- IPv4 ----------
export const ipToInt = (ip: string) => {
  const parts = ip.trim().split(".");
  if (parts.length !== 4 || parts.some(x => !/^\d{1,3}$/.test(x) || Number(x) > 255)) throw new Error(`“${ip.trim()}” is not an IPv4 address (four numbers 0–255).`);
  return parts.reduce((n, x) => n * 256 + Number(x), 0);
};
export const intToIp = (n: number) => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join(".");
export const ipBinary = (n: number) => n.toString(2).padStart(32, "0").replace(/(.{8})(?!$)/g, "$1.");
export function maskToPrefix(mask: string): number {
  const bits = ipToInt(mask).toString(2).padStart(32, "0");
  if (!/^1*0*$/.test(bits)) throw new Error(`${mask} is not a valid subnet mask (its 1-bits must be contiguous).`);
  return bits.indexOf("0") < 0 ? 32 : bits.indexOf("0");
}
export type Subnet = { address: string; prefix: number; mask: string; wildcard: string; network: string; broadcast: string; firstHost: string; lastHost: string; total: number; usable: number; type: string; addressInt: number; networkInt: number; maskInt: number };
/** Accepts 10.0.0.5/24, "10.0.0.5 255.255.255.0", "10.0.0.5/255.255.255.0" or a bare address (/32). */
export function subnet(input: string): Subnet {
  const text = input.trim();
  const m = text.match(/^([\d.]+)\s*(?:\/\s*|\s+)([\d.]+)$/);
  const address = m ? m[1] : text;
  const prefix = !m ? 32 : m[2].includes(".") ? maskToPrefix(m[2]) : Number(m[2]);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) throw new Error("The prefix length must be between /0 and /32.");
  const addressInt = ipToInt(address);
  const total = 2 ** (32 - prefix), maskInt = 2 ** 32 - total;
  const networkInt = Math.floor(addressInt / total) * total, broadcastInt = networkInt + total - 1;
  // RFC 3021: /31 point-to-point links use both addresses; /32 is a single host.
  const usable = prefix === 32 ? 1 : prefix === 31 ? 2 : total - 2;
  const first = prefix >= 31 ? networkInt : networkInt + 1, last = prefix >= 31 ? broadcastInt : broadcastInt - 1;
  return { address: intToIp(addressInt), prefix, mask: intToIp(maskInt), wildcard: intToIp(total - 1), network: intToIp(networkInt), broadcast: intToIp(broadcastInt), firstHost: intToIp(first), lastHost: intToIp(last), total, usable, type: ipType(addressInt), addressInt, networkInt, maskInt };
}
export function ipType(n: number): string {
  const inRange = (cidr: string) => { const [ip, p] = cidr.split("/"); const size = 2 ** (32 - Number(p)); return Math.floor(n / size) === Math.floor(ipToInt(ip) / size); };
  if (inRange("10.0.0.0/8") || inRange("172.16.0.0/12") || inRange("192.168.0.0/16")) return "private";
  if (inRange("100.64.0.0/10")) return "cgnat";
  if (inRange("127.0.0.0/8")) return "loopback";
  if (inRange("169.254.0.0/16")) return "link-local";
  if (inRange("224.0.0.0/4")) return "multicast";
  if (inRange("0.0.0.0/8") || inRange("240.0.0.0/4")) return "reserved";
  if (inRange("192.0.2.0/24") || inRange("198.51.100.0/24") || inRange("203.0.113.0/24")) return "documentation";
  return "public";
}
/** Splits a network into equal subnets of a longer prefix (first `limit` rows). */
export function splitSubnet(networkInt: number, prefix: number, newPrefix: number, limit = 64): { network: string; range: string; broadcast: string }[] {
  if (newPrefix <= prefix || newPrefix > 32) return [];
  const size = 2 ** (32 - newPrefix), count = 2 ** (newPrefix - prefix);
  return Array.from({ length: Math.min(count, limit) }, (_, i) => {
    const net = networkInt + i * size, bc = net + size - 1;
    return { network: `${intToIp(net)}/${newPrefix}`, range: newPrefix >= 31 ? `${intToIp(net)} – ${intToIp(bc)}` : `${intToIp(net + 1)} – ${intToIp(bc - 1)}`, broadcast: intToIp(bc) };
  });
}

// ---------- chmod ----------
/** Reads 755, 0755, 4755 or symbolic rwxr-xr-x / -rwsr-xr-x into a 12-bit mode. */
export function parseMode(input: string): number {
  const text = input.trim();
  if (/^[0-7]{1,4}$/.test(text)) return parseInt(text, 8);
  const sym = text.replace(/^[-dlcbps]?(?=[rwxsStT-]{9}$)/, "");
  if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(sym)) throw new Error("Use octal like 755 or symbols like rwxr-xr-x.");
  let mode = 0;
  [...sym].forEach((c, i) => {
    const bit = 8 - i;
    if (c === "r" || c === "w" || c === "x" || c === "s" || c === "t") mode |= 1 << bit;
    if (c === "s" || c === "S") mode |= i === 2 ? 0o4000 : 0o2000;
    if (c === "t" || c === "T") mode |= 0o1000;
  });
  return mode;
}
export function modeToSymbolic(mode: number): string {
  const chars = "rwxrwxrwx".split("").map((c, i) => mode & (1 << (8 - i)) ? c : "-");
  const special = (i: number, flag: number, on: string) => { if (mode & flag) chars[i] = chars[i] === "x" ? on : on.toUpperCase(); };
  special(2, 0o4000, "s"); special(5, 0o2000, "s"); special(8, 0o1000, "t");
  return chars.join("");
}
export const modeToOctal = (mode: number) => (mode > 0o777 ? mode.toString(8).padStart(4, "0") : mode.toString(8).padStart(3, "0"));
/** chmod u=rwx,g=rx,o=rx style. */
export function modeToClauses(mode: number): string {
  return (["u", "g", "o"] as const).map((who, i) => {
    const bits = (mode >> (6 - i * 3)) & 7;
    return `${who}=${bits & 4 ? "r" : ""}${bits & 2 ? "w" : ""}${bits & 1 ? "x" : ""}`;
  }).join(",") + (mode & 0o4000 ? ",u+s" : "") + (mode & 0o2000 ? ",g+s" : "") + (mode & 0o1000 ? ",+t" : "");
}

// ---------- colour ----------
export type Rgb = [number, number, number];
const NAMED: Record<string, string> = { black: "000000", white: "ffffff", red: "ff0000", green: "008000", blue: "0000ff", gray: "808080", grey: "808080", silver: "c0c0c0", navy: "000080", teal: "008080", orange: "ffa500", purple: "800080", yellow: "ffff00", maroon: "800000", olive: "808000", lime: "00ff00", aqua: "00ffff", fuchsia: "ff00ff", rebeccapurple: "663399", whitesmoke: "f5f5f5", tomato: "ff6347", gold: "ffd700", crimson: "dc143c", indigo: "4b0082", darkgray: "a9a9a9", lightgray: "d3d3d3", dimgray: "696969", slategray: "708090", royalblue: "4169e1", steelblue: "4682b4", forestgreen: "228b22", seagreen: "2e8b57", coral: "ff7f50", salmon: "fa8072", hotpink: "ff69b4", chocolate: "d2691e", beige: "f5f5dc", ivory: "fffff0", lavender: "e6e6fa" };
/** Parses #rgb, #rrggbb, #rrggbbaa (alpha ignored), rgb(), hsl() and common CSS colour names. */
export function parseColor(input: string): Rgb {
  const text = input.trim().toLowerCase();
  const named = NAMED[text];
  const hex = (named ? named : text.replace(/^#/, ""));
  if (/^[0-9a-f]{3,4}$/.test(hex)) return [0, 1, 2].map(i => parseInt(hex[i] + hex[i], 16)) as Rgb;
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(hex)) return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
  const fn = text.match(/^(rgba?|hsla?)\(\s*([^)]*)\)$/);
  if (fn) {
    const nums = fn[2].split(/[\s,/]+/).filter(Boolean).slice(0, 3);
    if (nums.length === 3) {
      if (fn[1].startsWith("rgb")) return nums.map(n => Math.round(Math.min(255, Math.max(0, n.endsWith("%") ? parseFloat(n) * 2.55 : parseFloat(n))))) as Rgb;
      return hslToRgb(parseFloat(nums[0]), parseFloat(nums[1]), parseFloat(nums[2]));
    }
  }
  throw new Error(`“${input.trim()}” is not a colour. Use #1f2937, rgb(31 41 55) or hsl(215 28% 17%).`);
}
export const rgbToHex = (rgb: Rgb) => `#${rgb.map(v => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
export function rgbToHsl([r, g, b]: Rgb): [number, number, number] {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255], max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return [h * 60, s * 100, l * 100];
}
export function hslToRgb(h: number, s: number, l: number): Rgb {
  const sn = s / 100, ln = l / 100, k = (n: number) => (n + h / 30) % 12, a = sn * Math.min(ln, 1 - ln);
  return [0, 8, 4].map(n => Math.round(255 * (ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))) as Rgb;
}
export const luminance = (rgb: Rgb) => rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
export function contrastRatio(a: Rgb, b: Rgb) { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
/** WCAG 2.2 thresholds: normal text AA 4.5 / AAA 7, large text AA 3 / AAA 4.5, UI components & graphics 3. */
export const WCAG = [{ key: "normal", aa: 4.5, aaa: 7 }, { key: "large", aa: 3, aaa: 4.5 }, { key: "ui", aa: 3, aaa: null }] as const;
/** Closest colour (same hue and saturation) to fg that reaches `target` against bg, by changing lightness only. */
export function suggestColor(fg: Rgb, bg: Rgb, target: number): Rgb | null {
  if (contrastRatio(fg, bg) >= target) return fg;
  const [h, s, l] = rgbToHsl(fg);
  const candidates: Rgb[] = [];
  for (const dir of [-1, 1]) {
    let lo = l, hi = dir < 0 ? 0 : 100;
    if (contrastRatio(hslToRgb(h, s, hi), bg) < target) continue;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (contrastRatio(hslToRgb(h, s, mid), bg) >= target) hi = mid; else lo = mid; }
    candidates.push(hslToRgb(h, s, hi));
  }
  if (!candidates.length) return null;
  const distance = (c: Rgb) => Math.abs(rgbToHsl(c)[2] - l);
  return candidates.sort((a, b) => distance(a) - distance(b))[0];
}

// ---------- download time ----------
export const SIZE_UNITS: Record<string, number> = { KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4 };
export const SPEED_UNITS: Record<string, number> = { Kbps: 1e3, Mbps: 1e6, Gbps: 1e9, "KB/s": 8e3, "MB/s": 8e6, "GB/s": 8e9 };
/** Seconds to move `size` (in sizeUnit) at `speed` (in speedUnit) when `efficiency` (0–1) of the link is usable. */
export function transferSeconds(size: number, sizeUnit: string, speed: number, speedUnit: string, efficiency = 1): number {
  if (!(size >= 0) || !(speed > 0) || !(efficiency > 0)) throw new Error("Enter a size of 0 or more and a speed above 0.");
  return size * SIZE_UNITS[sizeUnit] * 8 / (speed * SPEED_UNITS[speedUnit] * efficiency);
}
export function humanDuration(seconds: number, zh = false): string {
  if (seconds < 1) return zh ? `${(seconds * 1000).toFixed(0)} 毫秒` : `${(seconds * 1000).toFixed(0)} ms`;
  const units: [number, string, string][] = [[86400, "d", "天"], [3600, "h", "小时"], [60, "min", "分"], [1, "s", "秒"]];
  const total = Math.round(seconds), first = units.findIndex(([size]) => total >= size);
  // The two largest consecutive units, e.g. "2 h 5 min" (smaller remainders are dropped).
  return units.slice(first, first + 2).map(([size, en, cn], i) => {
    const n = i === 0 ? Math.floor(total / size) : Math.floor(total % units[first][0] / size);
    return n || i === 0 ? (zh ? `${n} ${cn}` : `${n} ${en}`) : "";
  }).filter(Boolean).join(" ");
}
