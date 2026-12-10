import { useEffect, useState, type ReactNode } from "react";
import type { Locale } from "./i18n";
import "./calculatorForm.css";

// Data checked 2026-12-10 against https://learn.chatgpt.com/docs/pricing (plans, limits, rate card)
// and https://help.openai.com/en/articles/20001106-codex-rate-card (rate card, speed multipliers).
// OpenAI publishes no USD price per credit, so the estimator reports credits only.
const CHECKED = "2026-12-10";
const plans = {
  free: ["Free", 0],
  go: ["Go", 8],
  plus: ["Plus", 20],
  pro100: ["Pro $100", 100],
  pro200: ["Pro $200", 200],
  pro500: ["Pro $500", 500],
  businessAnnual: ["Business (annual, 2+ seats)", 20],
  businessMonthly: ["Business (monthly)", 25],
} as const;
type PlanKey = keyof typeof plans;
// FX: Federal Reserve H.10, week of 2026-12-04 (GBP/EUR/AUD inverted from USD per unit).
// IDR: Bank Indonesia JISDOR 2026-12-09 = 18,391 (ECB 2026-12-09 cross rate 19,992.38 / 1.0880 ≈ 18,375 agrees).
// Tax: consumer rate on digital services, editable.
// CN 6%: VAT on value-added telecom / internet / IT services (13% is the goods rate).
// BR: varies — 2026 is the CBS/IBS test year with no collection by non-residents (KPMG, 2026-05-06);
// collection starts 2027-01-01 (CBS ≈ 8.8%) while ISS/PIS/COFINS still apply, so no single default.
const countries = {
  US: ["United States", "USD", 1, 0],
  SG: ["Singapore", "SGD", 1.2945, 9],
  CN: ["China", "CNY", 6.6701, 6],
  JP: ["Japan", "JPY", 160.55, 10],
  IN: ["India", "INR", 92.97, 18],
  GB: ["United Kingdom", "GBP", 0.769, 20],
  DE: ["Germany", "EUR", 0.922, 19],
  AU: ["Australia", "AUD", 1.516, 10],
  BR: ["Brazil", "BRL", 5.6746, 0],
  ID: ["Indonesia", "IDR", 18391, 11],
} as const;
type CountryKey = keyof typeof countries;
const taxNotes: Partial<Record<CountryKey, { en: string; zh: string }>> = {
  CN: { en: "6% VAT on internet / IT services. Your receipt may show no tax if the seller doesn't collect it.", zh: "互联网 / 信息技术服务增值税 6%。如果卖家不代收，账单上可能没有税。" },
  BR: { en: "Varies — enter the tax on your receipt. 2026 is the CBS/IBS test year; collection from foreign sellers starts in 2027 (CBS ≈ 8.8%).", zh: "因情况而异，请填账单上的实际税额。2026 年是 CBS/IBS 试行年，2027 年起向境外卖家征收（CBS 约 8.8%）。" },
  ID: { en: "11% effective (12% VAT on an 11/12 base).", zh: "实际 11%（12% 增值税按 11/12 税基计算）。" },
};
// Credits per 1M tokens at Standard speed: input, cached input, output.
const rates = {
  "gpt-6.2-astra": ["GPT-6.2 Astra", 200, 10, 1000],
  "gpt-6.2-sol": ["GPT-6.2 Sol", 50, 2.5, 250],
  "gpt-6.1-sol": ["GPT-6.1 Sol", 50, 2.5, 250],
  "gpt-6.1-terra": ["GPT-6.1 Terra", 25, 1.25, 125],
  "gpt-6-astra": ["GPT-6 Astra", 250, 25, 1250],
  "gpt-6-sol": ["GPT-6 Sol", 50, 5, 250],
  "gpt-6-luna": ["GPT-6 Luna", 2.5, 0.25, 12.5],
  "gpt-5.6-sol": ["GPT-5.6 Sol", 125, 12.5, 750],
  "gpt-5.6-terra": ["GPT-5.6 Terra", 50, 5, 300],
  "gpt-5.6-luna": ["GPT-5.6 Luna", 5, 0.5, 30],
  "gpt-5.3-codex": ["GPT-5.3-Codex", 43.75, 4.375, 350],
} as const;
type ModelKey = keyof typeof rates;
const fastModels = new Set<ModelKey>(["gpt-6.2-astra", "gpt-6.2-sol", "gpt-6.1-terra", "gpt-6.1-sol", "gpt-6-astra", "gpt-6-sol", "gpt-6-luna"]);
const ultrafastModels = new Set<ModelKey>(["gpt-6-astra", "gpt-6.1-sol", "gpt-6.2-astra", "gpt-6.2-sol"]);

const labels = (locale: Locale) =>
  locale === "zh"
    ? {
        local: "所有设置仅保存在此浏览器",
        country: "国家/地区", plan: "计划", seats: "席位", rate: "1 USD 兑换", tax: "税率 %",
        monthly: "每月估算", annual: "每年估算", usd: "税前美元基准",
        compare: "所有方案（当前国家、汇率和税率）", perMonth: "每月", perYear: "每年",
        caveat: `基于公开美元标价、可编辑汇率（美联储 H.10，2026-12-04；印尼盾为印尼央行 JISDOR，2026-12-09）和税率的估算，不是 OpenAI 结账报价。App Store、Google Play 和本地定价可能不同。Enterprise / Edu 需联系销售。价格核对于 ${CHECKED}。`,
        resetAt: "5 小时额度重置时间", weeklyAt: "每周额度重置时间（可选）", in5h: "从现在起 +5 小时", clear: "清除",
        remaining: "剩余时间", weeklyRemaining: "每周额度剩余时间", ready: "额度应已重置", at: "重置于", notSet: "未设置",
        resetHint: `从 Codex Usage 页面复制实际显示的重置时间，修改后自动保存在本机。Plus 和 Business 标准席位有 5 小时窗口，也可能有每周限额；Pro 目前没有 5 小时限额（${CHECKED} 核对）。此工具不会读取你的账户。`,
        model: "模型", speed: "速度", input: "输入 tokens", cached: "缓存输入 tokens", output: "输出 tokens", runs: "每月运行次数",
        credits: "单次估算 credits", monthCredits: "每月估算 credits", breakdown: "计算明细（输入 + 缓存 + 输出）",
        unsupported: "该模型不支持此速度，已按标准速度计算。",
        rateCard: `使用 ${CHECKED} 核对的官方 rate card（每百万 tokens 的 credits）。Fast 通常为标准的 2 倍，Ultrafast 为 6 倍（GPT-6.2 Astra / Sol 的购买 credits Ultrafast 至 2027-02-28 按 3 倍）。OpenAI 未公布每个 credit 的美元价格。实际用量以 Codex Usage 为准。`,
      }
    : {
        local: "All settings stay in this browser",
        country: "Country / region", plan: "Plan", seats: "Seats", rate: "Local currency per USD", tax: "Tax %",
        monthly: "Estimated monthly", annual: "Estimated annual", usd: "USD list-price subtotal",
        compare: "Every plan (this country, FX and tax)", perMonth: "Monthly", perYear: "Annual",
        caveat: `Estimate based on public USD list prices plus editable FX (Federal Reserve H.10, 2026-12-04; IDR from Bank Indonesia JISDOR, 2026-12-09) and tax—not an OpenAI checkout quote. App Store, Google Play and localized prices may differ. Enterprise / Edu: contact sales. Prices checked ${CHECKED}.`,
        resetAt: "5-hour limit resets at", weeklyAt: "Weekly limit resets at (optional)", in5h: "+5 hours from now", clear: "Clear",
        remaining: "Time remaining", weeklyRemaining: "Weekly limit time remaining", ready: "Limit should be reset", at: "Resets", notSet: "Not set",
        resetHint: `Copy the reset time shown on your Codex Usage page; changes save automatically on this device. Plus and Standard Business seats have a five-hour window and weekly limits may also apply; Pro plans currently have no five-hour limit (checked ${CHECKED}). This tool never reads your account.`,
        model: "Model", speed: "Speed", input: "Input tokens", cached: "Cached input tokens", output: "Output tokens", runs: "Runs per month",
        credits: "Estimated credits per run", monthCredits: "Estimated credits per month", breakdown: "Breakdown (input + cached + output)",
        unsupported: "This model doesn't offer that speed; Standard is used.",
        rateCard: `Uses the official rate card checked ${CHECKED} (credits per 1M tokens). Fast is usually 2× Standard and Ultrafast 6× (purchased-credit Ultrafast on GPT-6.2 Astra / Sol is 3× through 2027-02-28). OpenAI publishes no USD price per credit. Your Codex Usage page is authoritative.`,
      };

export function CodexTool({ kind, locale }: { kind: string; locale: Locale }) {
  if (kind === "codex-plan-cost") return <PlanCost locale={locale} />;
  if (kind === "codex-reset") return <ResetTimer locale={locale} />;
  return <CreditEstimator locale={locale} />;
}
function Shell({ children, locale }: { children: ReactNode; locale: Locale }) {
  return (
    <section className="workbench codex-tool">
      <div className="work-head">
        <b>CODEX</b>
        <span>● {labels(locale).local}</span>
      </div>
      {children}
      <p className="codex-source">
        <a href="https://learn.chatgpt.com/docs/pricing" target="_blank" rel="noreferrer">OpenAI pricing source ↗</a>
        {" · "}
        <a href="https://help.openai.com/en/articles/20001106-codex-rate-card" target="_blank" rel="noreferrer">Codex rate card ↗</a>
      </p>
    </section>
  );
}
function PlanCost({ locale }: { locale: Locale }) {
  const t = labels(locale),
    [country, setCountry] = useState<keyof typeof countries>("SG"),
    [plan, setPlan] = useState<PlanKey>("plus"),
    [seats, setSeats] = useState(1),
    preset = countries[country],
    [rate, setRate] = useState<number>(preset[2]),
    [tax, setTax] = useState<number>(preset[3]);
  const business = plan.startsWith("business"),
    seatCount = business ? Math.max(plan === "businessAnnual" ? 2 : 1, seats) : 1,
    local = (usd: number) => usd * rate * (1 + tax / 100),
    subtotal = plans[plan][1] * seatCount,
    total = local(subtotal),
    format = (value: number) =>
      new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en-US", { style: "currency", currency: preset[1], maximumFractionDigits: preset[1] === "JPY" || preset[1] === "IDR" ? 0 : 2 }).format(value);
  return (
    <Shell locale={locale}>
      <div className="codex-grid">
        <label>
          {t.country}
          <select value={country} onChange={(e) => { const next = e.target.value as keyof typeof countries; setCountry(next); setRate(countries[next][2]); setTax(countries[next][3]); }}>
            {Object.entries(countries).map(([key, value]) => <option key={key} value={key}>{value[0]} · {value[1]}</option>)}
          </select>
        </label>
        <label>
          {t.plan}
          <select value={plan} onChange={(e) => setPlan(e.target.value as PlanKey)}>
            {Object.entries(plans).map(([key, value]) => <option key={key} value={key}>{value[0]} · ${value[1]}/mo</option>)}
          </select>
        </label>
        {business && <label>{t.seats}<input type="number" min={plan === "businessAnnual" ? 2 : 1} value={seats} onChange={(e) => setSeats(Number(e.target.value))} /></label>}
        <label>{t.rate} ({preset[1]})<input type="number" min="0" step="0.0001" value={rate} onChange={(e) => setRate(Number(e.target.value))} /></label>
        <label>{t.tax}<input type="number" min="0" step="0.1" value={tax} onChange={(e) => setTax(Number(e.target.value))} />{taxNotes[country] && <small className="calc-hint">{taxNotes[country]![locale === "zh" ? "zh" : "en"]}</small>}</label>
      </div>
      <div className="result">
        <div><span>{t.usd}</span><strong>${subtotal.toFixed(2)}</strong></div>
        <div><span>{t.monthly}</span><strong>{format(total)}</strong></div>
        <div><span>{t.annual}</span><strong>{format(total * 12)}</strong></div>
      </div>
      <details className="calc-table" open>
        <summary>{t.compare}</summary>
        <div className="calc-table-scroll">
          <table>
            <thead><tr><th>{t.plan}</th><th>USD</th><th>{t.perMonth}</th><th>{t.perYear}</th></tr></thead>
            <tbody>{Object.entries(plans).map(([key, [name, usd]]) => <tr key={key} aria-current={key === plan || undefined} onClick={() => setPlan(key as PlanKey)} style={key === plan ? { fontWeight: 700 } : undefined}><td>{name}</td><td>${usd}</td><td>{format(local(usd))}</td><td>{format(local(usd) * 12)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
      <p className="note">{t.caveat}</p>
    </Shell>
  );
}
function useStored(key: string) {
  const [value, setValue] = useState(() => { try { return localStorage.getItem(key) || ""; } catch { return ""; } });
  const update = (next: string) => { setValue(next); try { if (next) localStorage.setItem(key, next); else localStorage.removeItem(key); } catch { /* private mode */ } };
  return [value, update] as const;
}
const toLocalInput = (d: Date) => { const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
function ResetTimer({ locale }: { locale: Locale }) {
  const t = labels(locale),
    [resetAt, setResetAt] = useStored("codex-reset-at"),
    [weeklyAt, setWeeklyAt] = useStored("codex-weekly-reset-at"),
    [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const countdown = (value: string) => {
    if (!value) return t.notSet;
    const remaining = new Date(value).getTime() - now;
    if (!Number.isFinite(remaining)) return t.notSet;
    if (remaining <= 0) return t.ready;
    return `${Math.floor(remaining / 86400000)}d ${Math.floor(remaining / 3600000) % 24}h ${Math.floor(remaining / 60000) % 60}m ${Math.floor(remaining / 1000) % 60}s`;
  };
  const when = (value: string) => value ? new Date(value).toLocaleString(locale === "zh" ? "zh-CN" : undefined, { weekday: "short", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  return (
    <Shell locale={locale}>
      <div className="codex-grid">
        <label>{t.resetAt}<input type="datetime-local" value={resetAt} onChange={(e) => setResetAt(e.target.value)} /></label>
        <label>{t.weeklyAt}<input type="datetime-local" value={weeklyAt} onChange={(e) => setWeeklyAt(e.target.value)} /></label>
      </div>
      <div className="calc-tools">
        <button type="button" onClick={() => setResetAt(toLocalInput(new Date(Date.now() + 5 * 3600000)))}>{t.in5h}</button>
        <button type="button" onClick={() => { setResetAt(""); setWeeklyAt(""); }}>{t.clear}</button>
      </div>
      <div className="result">
        <div><span>{t.remaining}{resetAt && <small className="calc-hint">{t.at} {when(resetAt)}</small>}</span><strong>{countdown(resetAt)}</strong></div>
        <div><span>{t.weeklyRemaining}{weeklyAt && <small className="calc-hint">{t.at} {when(weeklyAt)}</small>}</span><strong>{countdown(weeklyAt)}</strong></div>
      </div>
      <p className="note">{t.resetHint}</p>
    </Shell>
  );
}
function CreditEstimator({ locale }: { locale: Locale }) {
  const t = labels(locale),
    [model, setModel] = useState<ModelKey>("gpt-6.2-sol"),
    [speed, setSpeed] = useState<"standard" | "fast" | "ultrafast">("standard"),
    [input, setInput] = useState(100000),
    [cached, setCached] = useState(50000),
    [output, setOutput] = useState(20000),
    [runs, setRuns] = useState(100),
    [, ...r] = rates[model],
    supported = speed === "standard" || (speed === "fast" ? fastModels.has(model) : ultrafastModels.has(model)),
    multiplier = !supported ? 1 : speed === "fast" ? 2 : speed === "ultrafast" ? 6 : 1,
    parts = [(input * r[0]) / 1e6, (cached * r[1]) / 1e6, (output * r[2]) / 1e6].map(v => v * multiplier),
    total = parts.reduce((a, b) => a + b, 0),
    fmt = (v: number) => new Intl.NumberFormat(locale === "zh" ? "zh-CN" : "en-US", { maximumFractionDigits: 2 }).format(v);
  return (
    <Shell locale={locale}>
      <div className="codex-grid">
        <label>{t.model}<select value={model} onChange={(e) => setModel(e.target.value as ModelKey)}>{Object.entries(rates).map(([key, [name, a, b, c]]) => <option key={key} value={key}>{name} · {a} / {b} / {c}</option>)}</select></label>
        <label>{t.speed}<select value={speed} onChange={(e) => setSpeed(e.target.value as typeof speed)}><option value="standard">Standard 1×</option><option value="fast">Fast 2×</option><option value="ultrafast">Ultrafast 6×</option></select></label>
        <label>{t.runs}<input type="number" min="0" value={runs} onChange={(e) => setRuns(Number(e.target.value))} /></label>
        <label>{t.input}<input type="number" min="0" value={input} onChange={(e) => setInput(Number(e.target.value))} /></label>
        <label>{t.cached}<input type="number" min="0" value={cached} onChange={(e) => setCached(Number(e.target.value))} /></label>
        <label>{t.output}<input type="number" min="0" value={output} onChange={(e) => setOutput(Number(e.target.value))} /></label>
      </div>
      {!supported && <p className="note">{t.unsupported}</p>}
      <div className="result">
        <div><span>{t.credits}</span><strong>{fmt(total)}</strong></div>
        <div><span>{t.monthCredits}</span><strong>{fmt(total * Math.max(0, runs))}</strong></div>
        <div><span>{t.breakdown}</span><strong>{parts.map(fmt).join(" + ")}</strong></div>
      </div>
      <p className="note">{t.rateCard}</p>
    </Shell>
  );
}
