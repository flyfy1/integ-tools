import { amortize, breakEvenRent, cagr as cagrRate, equalPrincipal, growthPath, monthlyPayment, monthsToTarget, payoffVsInvest, rentVsBuy, runway as runwayModel, yearlySchedule } from "./financeMath.ts";

export type CalculatorValues = Record<string, number>;
/** `money` fields get a currency hint; `advanced` fields sit in a collapsed group. */
export type CalculatorField = { key: string; label: string; defaultValue: number; min?: number; max?: number; step?: number; suffix?: string; money?: boolean; advanced?: boolean };
export type ResultRow = { key: string; label: string; value: string };
/** Formatters; the UI passes locale/currency-aware ones, static pages use plain numbers. */
export type Fmt = { money: (n: number) => string; num: (n: number) => string; pct: (n: number) => string };
export type Lang = "en" | "zh";
export type Tone = "accent" | "text" | "muted" | "danger";
export type ChartSpec = { x: number[]; xLabel: string; xPercent?: boolean; focus?: number; series: { label: string; values: number[]; tone: Tone; dashed?: boolean }[]; zero?: boolean };
export type TableSpec = { file: string; columns: { label: string; money?: boolean }[]; rows: number[][] };
export type SplitSpec = { parts: { label: string; value: number; tone: Tone }[] };
export type Preset = { label: string; values: CalculatorValues };
export type CalculatorDefinition = {
  fields: CalculatorField[];
  calculate: (values: CalculatorValues, fmt?: Fmt) => ResultRow[];
  headline?: (values: CalculatorValues, fmt: Fmt, lang: Lang) => string;
  chart?: (values: CalculatorValues) => ChartSpec | undefined;
  table?: (values: CalculatorValues) => TableSpec | undefined;
  split?: (values: CalculatorValues) => SplitSpec | undefined;
  presets?: Preset[];
};

const fixed = (value: number, digits = 2) => new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(Number.isFinite(value) ? value : 0);
export const plainFmt: Fmt = { money: value => fixed(value), num: value => fixed(value), pct: value => `${fixed(value)}%` };
const row = (key: string, label: string, value: string | number): ResultRow => ({ key, label, value: String(value) });
const field = (key: string, label: string, defaultValue: number, extras: Partial<CalculatorField> = {}): CalculatorField => ({ key, label, defaultValue, ...extras });
const money = (key: string, label: string, defaultValue: number, extras: Partial<CalculatorField> = {}) => field(key, label, defaultValue, { money: true, min: 0, ...extras });
const pctField = (key: string, label: string, defaultValue: number, extras: Partial<CalculatorField> = {}) => field(key, label, defaultValue, { step: .1, ...extras });
/** "4y 2m" is translated by translateResultValue. */
const duration = (months: number) => `${Math.floor(months / 12)}y ${months % 12}m`;
const say = (lang: Lang, en: string, zh: string) => lang === "zh" ? zh : en;
const spanEn = (months: number) => { const y = Math.floor(months / 12), m = months % 12; return [y && `${y} year${y > 1 ? "s" : ""}`, m && `${m} month${m > 1 ? "s" : ""}`].filter(Boolean).join(" ") || "0 months"; };
const spanZh = (months: number) => { const y = Math.floor(months / 12), m = months % 12; return [y && `${y} 年`, m && `${m} 个月`].filter(Boolean).join(" ") || "0 个月"; };
const span = (lang: Lang, months: number) => lang === "zh" ? spanZh(months) : spanEn(months);
const years = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);

const loanOf = (v: CalculatorValues) => Math.max(0, v.homePrice - v.downPayment);
const rentBuyInput = (v: CalculatorValues) => ({ homePrice: v.homePrice, monthlyRent: v.monthlyRent, years: Math.max(1, v.years), homeGrowth: v.homeGrowth, downPercent: v.downPercent, annualRate: v.annualRate, termYears: v.termYears, rentGrowth: v.rentGrowth, ownCostPercent: v.ownCostPercent, investReturn: v.investReturn, closingPercent: v.closingPercent, sellingPercent: v.sellingPercent });
const rentalNumbers = (v: CalculatorValues) => {
  const gross = v.monthlyRent * 12, effective = gross * (1 - v.vacancyPercent / 100), noi = effective - v.annualExpenses;
  const down = v.propertyPrice * v.downPercent / 100, payment = monthlyPayment(v.propertyPrice - down, v.annualRate, v.termYears * 12);
  const cashFlow = noi - payment * 12;
  return { gross, noi, down, payment, cashFlow, coc: down > 0 ? cashFlow / down * 100 : NaN };
};
const fireNumbers = (v: CalculatorValues) => {
  const target = v.annualSpending / (v.withdrawalRate / 100 || .04);
  return { target, ...monthsToTarget(v.investments, v.monthlySavings, v.annualReturn, target) };
};
const runwayNumbers = (v: CalculatorValues) => runwayModel(v.cash, v.monthlyRevenue, v.monthlyExpenses, v.monthlyGrowth, v.expenseGrowth);
const profitNumbers = (v: CalculatorValues) => {
  const fees = v.salePrice * v.fees / 100, profit = v.salePrice - v.productCost - fees - v.adCost;
  return { fees, profit, breakEven: profit > 0 ? Math.ceil(v.fixedCosts / profit) : NaN };
};
const roasNumbers = (v: CalculatorValues) => {
  const fees = v.salePrice * v.fees / 100, margin = v.salePrice - v.productCost - fees - v.variableCost, target = margin - v.salePrice * v.targetMargin / 100;
  return { fees, margin, roas: margin > 0 ? v.salePrice / margin : NaN, targetRoas: target > 0 ? v.salePrice / target : NaN };
};
const freelanceNumbers = (v: CalculatorValues) => {
  const gross = v.incomeGoal / Math.max(.01, 1 - v.taxRate / 100) + v.annualExpenses, hourly = gross / Math.max(1, v.billableHours), posted = hourly / Math.max(.01, 1 - v.feePercent / 100);
  return { gross, hourly, posted, project: posted * v.projectHours };
};

export const calculators: Record<string, CalculatorDefinition> = {
  mortgage: {
    fields: [money("homePrice", "Home price", 500000), money("downPayment", "Down payment", 100000), pctField("annualRate", "Interest rate %", 4, { step: .01, min: 0, max: 30 }), field("termYears", "Term years", 30, { min: 1, max: 50 })],
    calculate: (v, f = plainFmt) => {
      const principal = loanOf(v), x = amortize(principal, v.annualRate, v.termYears * 12), ep = equalPrincipal(principal, v.annualRate, v.termYears * 12);
      return [row("loanAmount", "Loan amount", f.money(principal)), row("monthlyPayment", "Monthly payment", f.money(x.payment)), row("totalInterest", "Total interest", f.money(x.interest)), row("totalRepayment", "Total repayment", f.money(principal + x.interest)), row("equalPrincipalFirst", "Equal-principal first payment", f.money(ep.first)), row("equalPrincipalInterest", "Equal-principal total interest", f.money(ep.interest))];
    },
    headline: (v, f, lang) => {
      const principal = loanOf(v), x = amortize(principal, v.annualRate, v.termYears * 12), ep = equalPrincipal(principal, v.annualRate, v.termYears * 12), share = principal ? x.interest / principal * 100 : 0;
      return say(lang, `You'd pay ${f.money(x.payment)} a month for ${v.termYears} years, including ${f.money(x.interest)} of interest (${f.pct(share)} of the loan). Equal-principal repayment starts at ${f.money(ep.first)} but saves ${f.money(x.interest - ep.interest)} in interest.`, `每月还款 ${f.money(x.payment)}，${v.termYears} 年共付利息 ${f.money(x.interest)}（相当于贷款额的 ${f.pct(share)}）。若选等额本金，首月 ${f.money(ep.first)}，总利息少 ${f.money(x.interest - ep.interest)}。`);
    },
    chart: v => {
      const x = amortize(loanOf(v), v.annualRate, v.termYears * 12), yearly = yearlySchedule(x.rows);
      let p = 0, i = 0; const paidP = [0], paidI = [0];
      for (const y of yearly) { p += y.principal; i += y.interest; paidP.push(p); paidI.push(i); }
      return { x: years(yearly.length), xLabel: "Year", series: [{ label: "Balance", values: [loanOf(v), ...yearly.map(y => y.balance)], tone: "accent" }, { label: "Principal paid", values: paidP, tone: "muted" }, { label: "Interest paid", values: paidI, tone: "danger", dashed: true }] };
    },
    table: v => ({ file: "amortization.csv", columns: [{ label: "Year" }, { label: "Payment", money: true }, { label: "Principal", money: true }, { label: "Interest", money: true }, { label: "Balance", money: true }], rows: yearlySchedule(amortize(loanOf(v), v.annualRate, v.termYears * 12).rows).map(y => [y.year, y.payment, y.principal, y.interest, y.balance]) }),
  },
  leverage: {
    fields: [money("propertyValue", "Property value", 500000), pctField("downPercent", "Down payment %", 20, { min: 0, max: 100 }), pctField("dropPercent", "Price drop %", 15, { min: 0, max: 100 }), pctField("annualRate", "Interest rate %", 4, { step: .01, min: 0 })],
    calculate: (v, f = plainFmt) => {
      const equity = v.propertyValue * v.downPercent / 100, loan = v.propertyValue - equity, after = v.propertyValue * (1 - v.dropPercent / 100) - loan;
      return [row("loan", "Loan", f.money(loan)), row("leverage", "Leverage", `${equity ? (v.propertyValue / equity).toFixed(2) : 0}×`), row("equityAfterDrop", "Equity after drop", f.money(after)), row("equityChange", "Equity change", equity ? f.pct((after - equity) / equity * 100) : "Undefined"), row("annualInterest", "First-year interest", f.money(loan * v.annualRate / 100)), row("breakEvenGrowth", "Price growth to cover interest", f.pct(v.propertyValue ? loan * v.annualRate / v.propertyValue : 0))];
    },
    headline: (v, f, lang) => {
      const equity = v.propertyValue * v.downPercent / 100, loan = v.propertyValue - equity, after = v.propertyValue * (1 - v.dropPercent / 100) - loan, lev = equity ? v.propertyValue / equity : 0, change = equity ? (after - equity) / equity * 100 : 0;
      return say(lang, `${f.money(equity)} of equity controls a ${f.money(v.propertyValue)} property (${lev.toFixed(1)}× leverage). A ${f.pct(v.dropPercent)} price fall moves your equity by ${f.pct(change)} to ${f.money(after)}; a ${f.pct(v.downPercent)} fall wipes it out.`, `用 ${f.money(equity)} 的本金撬动 ${f.money(v.propertyValue)} 的房产（${lev.toFixed(1)} 倍杠杆）。房价跌 ${f.pct(v.dropPercent)}，你的净值变化 ${f.pct(change)}，剩 ${f.money(after)}；跌 ${f.pct(v.downPercent)} 本金就全部亏光。`);
    },
    chart: v => {
      const steps = Array.from({ length: 17 }, (_, i) => -40 + i * 5), equity = v.propertyValue * v.downPercent / 100, loan = v.propertyValue - equity;
      return { x: steps, xLabel: "Price change %", xPercent: true, zero: true, focus: -v.dropPercent, series: [{ label: "Your equity", values: steps.map(s => v.propertyValue * (1 + s / 100) - loan), tone: "accent" }, { label: "Down payment", values: steps.map(() => equity), tone: "muted", dashed: true }] };
    },
  },
  prepayment: {
    fields: [money("balance", "Loan balance", 400000), pctField("annualRate", "Interest rate %", 4, { step: .01, min: 0 }), field("termYears", "Term years", 25, { min: 1, max: 50 }), money("extraMonthly", "Extra / month", 500), money("lumpSum", "One-time prepayment", 0)],
    calculate: (v, f = plainFmt) => {
      const base = amortize(v.balance, v.annualRate, v.termYears * 12), fast = amortize(v.balance, v.annualRate, v.termYears * 12, v.extraMonthly, v.lumpSum);
      return [row("monthlyPayment", "Monthly payment", f.money(base.payment)), row("monthsSaved", "Months saved", f.num(base.months - fast.months)), row("interestSaved", "Interest saved", f.money(base.interest - fast.interest)), row("newPayoff", "New payoff", `${fast.months} months`)];
    },
    headline: (v, f, lang) => {
      const base = amortize(v.balance, v.annualRate, v.termYears * 12), fast = amortize(v.balance, v.annualRate, v.termYears * 12, v.extraMonthly, v.lumpSum);
      const what = [v.extraMonthly > 0 && say(lang, `an extra ${f.money(v.extraMonthly)} a month`, `每月多还 ${f.money(v.extraMonthly)}`), v.lumpSum > 0 && say(lang, `${f.money(v.lumpSum)} now`, `现在一次性还 ${f.money(v.lumpSum)}`)].filter(Boolean).join(say(lang, " plus ", "，再加 "));
      if (!what) return say(lang, `Enter an extra monthly amount or a one-time prepayment to see how much sooner the loan is paid off.`, `填入每月额外还款或一次性提前还款，看看能提前多久还清。`);
      return say(lang, `Paying ${what} clears the loan in ${spanEn(fast.months)} instead of ${spanEn(base.months)} — ${spanEn(base.months - fast.months)} sooner — and saves ${f.money(base.interest - fast.interest)} in interest.`, `${what}，${spanZh(fast.months)}即可还清（原本 ${spanZh(base.months)}），提前 ${spanZh(base.months - fast.months)}，省下利息 ${f.money(base.interest - fast.interest)}。`);
    },
    chart: v => {
      const base = yearlySchedule(amortize(v.balance, v.annualRate, v.termYears * 12).rows), fast = yearlySchedule(amortize(v.balance, v.annualRate, v.termYears * 12, v.extraMonthly, v.lumpSum).rows);
      const start = Math.max(0, v.balance - (v.lumpSum || 0));
      return { x: years(base.length), xLabel: "Year", series: [{ label: "Original schedule", values: [v.balance, ...base.map(y => y.balance)], tone: "muted", dashed: true }, { label: "With prepayment", values: [start, ...base.map((_, i) => fast[i]?.balance ?? 0)], tone: "accent" }] };
    },
  },
  rentbuy: {
    fields: [money("homePrice", "Home price", 500000), money("monthlyRent", "Monthly rent", 2200), field("years", "Years", 10, { min: 1, max: 40 }), pctField("homeGrowth", "Home growth %", 3), pctField("downPercent", "Down payment %", 20, { advanced: true, min: 0, max: 100 }), pctField("annualRate", "Interest rate %", 4, { advanced: true, step: .01, min: 0 }), field("termYears", "Term years", 30, { advanced: true, min: 1, max: 50 }), pctField("rentGrowth", "Rent growth %", 3, { advanced: true }), pctField("ownCostPercent", "Ownership costs % / year", 1.5, { advanced: true, min: 0 }), pctField("investReturn", "Investment return %", 5, { advanced: true }), pctField("closingPercent", "Buying costs %", 3, { advanced: true, min: 0 }), pctField("sellingPercent", "Selling costs %", 6, { advanced: true, min: 0 })],
    calculate: (v, f = plainFmt) => {
      const x = rentVsBuy(rentBuyInput(v)), be = breakEvenRent(rentBuyInput(v));
      return [row("buyerWorth", "Net worth if you buy", f.money(x.buyerWorth)), row("renterWorth", "Net worth if you rent", f.money(x.renterWorth)), row("betterChoice", "Better choice", x.buyerWorth >= x.renterWorth ? "Buy" : "Rent"), row("breakEvenRent", "Break-even rent", Number.isFinite(be) ? f.money(be) : "Not viable"), row("rentPaid", "Rent paid", f.money(x.rentPaid))];
    },
    headline: (v, f, lang) => {
      const input = rentBuyInput(v), x = rentVsBuy(input), be = breakEvenRent(input), diff = Math.abs(x.buyerWorth - x.renterWorth), buy = x.buyerWorth >= x.renterWorth;
      const long = rentVsBuy(input, Math.max(30, input.years)).yearly, first = long.find(y => y.buyer >= y.renter);
      const when = first ? say(lang, ` Buying pulls ahead if you stay ${first.year}+ years.`, `住满 ${first.year} 年以上买房更划算。`) : say(lang, ` Renting stays ahead for at least 30 years.`, `30 年内租房都更划算。`);
      const beText = Number.isFinite(be) ? say(lang, `If you can rent a similar home for less than ${f.money(be)} a month, renting is better over ${input.years} years. `, `如果能以低于每月 ${f.money(be)} 租到同类房子，${input.years} 年内租房更划算。`) : "";
      return beText + say(lang, `At ${f.money(v.monthlyRent)}, ${buy ? "buying" : "renting"} leaves you about ${f.money(diff)} better off.`, `按月租 ${f.money(v.monthlyRent)} 算，${buy ? "买房" : "租房"}约多出 ${f.money(diff)} 净资产。`) + when;
    },
    chart: v => {
      const input = rentBuyInput(v), yearly = rentVsBuy(input, Math.max(input.years, 15)).yearly;
      return { x: [0, ...yearly.map(y => y.year)], xLabel: "Year", focus: input.years, series: [{ label: "Buy", values: [v.homePrice * (1 - v.sellingPercent / 100) - v.homePrice * (1 - v.downPercent / 100), ...yearly.map(y => y.buyer)], tone: "accent" }, { label: "Rent", values: [v.homePrice * (v.downPercent + v.closingPercent) / 100, ...yearly.map(y => y.renter)], tone: "text", dashed: true }] };
    },
  },
  rental: {
    fields: [money("propertyPrice", "Property price", 500000), money("monthlyRent", "Monthly rent", 3000), money("annualExpenses", "Annual expenses", 8000), pctField("downPercent", "Down payment %", 20, { min: 0, max: 100 }), pctField("annualRate", "Interest rate %", 4, { step: .01, min: 0 }), field("termYears", "Term years", 30, { min: 1, max: 50 }), pctField("vacancyPercent", "Vacancy %", 0, { min: 0, max: 100 })],
    calculate: (v, f = plainFmt) => {
      const x = rentalNumbers(v);
      return [row("noi", "Net operating income", f.money(x.noi)), row("monthlyPayment", "Monthly payment", f.money(x.payment)), row("annualCashFlow", "Annual cash flow", f.money(x.cashFlow)), row("cashOnCash", "Cash-on-cash return", Number.isFinite(x.coc) ? f.pct(x.coc) : "Undefined"), row("grossYield", "Gross yield", f.pct(v.propertyPrice ? x.gross / v.propertyPrice * 100 : 0)), row("capRate", "Cap rate", f.pct(v.propertyPrice ? x.noi / v.propertyPrice * 100 : 0))];
    },
    headline: (v, f, lang) => {
      const x = rentalNumbers(v), cap = v.propertyPrice ? x.noi / v.propertyPrice * 100 : 0, monthly = x.cashFlow / 12;
      return monthly >= 0
        ? say(lang, `After vacancy, expenses and a ${f.money(x.payment)} mortgage payment, the property puts ${f.money(monthly)} a month in your pocket — ${f.pct(x.coc)} a year on ${f.money(x.down)} down. Cap rate: ${f.pct(cap)}.`, `扣除空置、费用和每月 ${f.money(x.payment)} 的房贷后，每月净现金流 ${f.money(monthly)}，首付 ${f.money(x.down)} 的年现金回报率 ${f.pct(x.coc)}。资本化率 ${f.pct(cap)}。`)
        : say(lang, `After vacancy, expenses and a ${f.money(x.payment)} mortgage payment, you'd top up ${f.money(-monthly)} a month (negative cash flow). The property only pays off if it appreciates. Cap rate: ${f.pct(cap)}.`, `扣除空置、费用和每月 ${f.money(x.payment)} 的房贷后，每月要倒贴 ${f.money(-monthly)}（负现金流），只能靠房价上涨赚钱。资本化率 ${f.pct(cap)}。`);
    },
    split: v => { const x = rentalNumbers(v), effective = x.gross * (1 - v.vacancyPercent / 100); return { parts: [{ label: "Vacancy", value: x.gross - effective, tone: "muted" }, { label: "Annual expenses", value: v.annualExpenses, tone: "text" }, { label: "Mortgage", value: x.payment * 12, tone: "danger" }, { label: "Annual cash flow", value: Math.max(0, x.cashFlow), tone: "accent" }] }; },
  },
  compound: {
    fields: [money("starting", "Starting amount", 10000), money("monthly", "Monthly contribution", 500), pctField("annualReturn", "Annual return %", 7), field("years", "Years", 20, { min: 0, max: 100 })],
    calculate: (v, f = plainFmt) => { const x = growthPath(v.starting, v.monthly, v.annualReturn, v.years); return [row("futureValue", "Future value", f.money(x.balance)), row("contributed", "Contributed", f.money(x.contributed)), row("growth", "Growth", f.money(x.balance - x.contributed))]; },
    headline: (v, f, lang) => { const x = growthPath(v.starting, v.monthly, v.annualReturn, v.years), share = x.balance ? (x.balance - x.contributed) / x.balance * 100 : 0; return say(lang, `After ${v.years} years you'd have ${f.money(x.balance)}: ${f.money(x.contributed)} you put in and ${f.money(x.balance - x.contributed)} of growth (${f.pct(share)} of the total).`, `${v.years} 年后共有 ${f.money(x.balance)}：本金投入 ${f.money(x.contributed)}，复利增长 ${f.money(x.balance - x.contributed)}（占总额 ${f.pct(share)}）。`); },
    chart: v => { const p = growthPath(v.starting, v.monthly, v.annualReturn, v.years).path; return { x: p.map(y => y.year), xLabel: "Year", series: [{ label: "Balance", values: p.map(y => y.balance), tone: "accent" }, { label: "Contributed", values: p.map(y => y.contributed), tone: "muted", dashed: true }] }; },
    table: v => ({ file: "compound-growth.csv", columns: [{ label: "Year" }, { label: "Contributed", money: true }, { label: "Growth", money: true }, { label: "Balance", money: true }], rows: growthPath(v.starting, v.monthly, v.annualReturn, v.years).path.slice(1).map(y => [y.year, y.contributed, y.balance - y.contributed, y.balance]) }),
  },
  fire: {
    fields: [money("annualSpending", "Annual spending", 60000), money("investments", "Current investments", 150000), money("monthlySavings", "Monthly savings", 2500), pctField("withdrawalRate", "Withdrawal rate %", 4, { min: .1 }), pctField("annualReturn", "Annual return %", 5), field("currentAge", "Current age", 35, { min: 0, max: 100 })],
    calculate: (v, f = plainFmt) => { const x = fireNumbers(v); return [row("fireTarget", "FIRE target", f.money(x.target)), row("estimatedTime", "Estimated time", x.reached ? duration(x.months) : "100+ years"), row("fireAge", "FIRE age", x.reached ? f.num(Math.floor(v.currentAge + x.months / 12)) : "—"), row("gap", "Gap", f.money(Math.max(0, x.target - v.investments)))]; },
    headline: (v, f, lang) => {
      const x = fireNumbers(v);
      if (!x.reached) return say(lang, `At this savings rate and a ${f.pct(v.annualReturn)} return, the ${f.money(x.target)} target is more than 100 years away. Save more or spend less.`, `按当前储蓄和 ${f.pct(v.annualReturn)} 的年回报，${f.money(x.target)} 的目标 100 年内达不到，需要多存或少花。`);
      return say(lang, `You need ${f.money(x.target)} (${f.num(100 / (v.withdrawalRate || 4))}× annual spending). Saving ${f.money(v.monthlySavings)} a month at a ${f.pct(v.annualReturn)} real return gets you there in ${spanEn(x.months)}, around age ${Math.floor(v.currentAge + x.months / 12)}.`, `需要 ${f.money(x.target)}（年支出的 ${f.num(100 / (v.withdrawalRate || 4))} 倍）。每月存 ${f.money(v.monthlySavings)}、实际年化 ${f.pct(v.annualReturn)}，约 ${spanZh(x.months)}后达成，届时约 ${Math.floor(v.currentAge + x.months / 12)} 岁。`);
    },
    chart: v => {
      // Yearly samples, plus the exact month the target is reached (e.g. age 55.7, not 56).
      const x = fireNumbers(v), partial = x.reached && x.months % 12 > 0, path = partial ? [...x.path, x.target] : x.path;
      const ages = path.map((_, i) => partial && i === path.length - 1 ? Math.round((v.currentAge + x.months / 12) * 10) / 10 : v.currentAge + i);
      const shown = path.slice(0, 61);
      return { x: ages.slice(0, 61), xLabel: "Age", series: [{ label: "Portfolio", values: shown, tone: "accent" }, { label: "FIRE target", values: shown.map(() => x.target), tone: "danger", dashed: true }] }; },
  },
  payoffinvest: {
    fields: [money("loanBalance", "Loan balance", 100000), pctField("loanRate", "Loan rate %", 5, { min: 0 }), field("termYears", "Years remaining", 15, { min: 1, max: 50 }), money("extraMonthly", "Extra / month", 1000), pctField("investmentReturn", "Investment return %", 7)],
    calculate: (v, f = plainFmt) => { const x = payoffVsInvest(v.loanBalance, v.loanRate, v.termYears, v.extraMonthly, v.investmentReturn); return [row("prepayWorth", "Net worth if you prepay", f.money(x.prepayWorth)), row("investWorth", "Net worth if you invest", f.money(x.investWorth)), row("betterChoice", "Better choice", x.prepayWorth >= x.investWorth ? "Pay off debt" : "Invest"), row("interestSaved", "Interest saved", f.money(x.interestSaved)), row("monthsSaved", "Months saved", f.num(x.monthsSaved))]; },
    headline: (v, f, lang) => {
      const x = payoffVsInvest(v.loanBalance, v.loanRate, v.termYears, v.extraMonthly, v.investmentReturn), prepay = x.prepayWorth >= x.investWorth, diff = Math.abs(x.prepayWorth - x.investWorth);
      return say(lang, `Over ${v.termYears} years, ${prepay ? "prepaying the loan" : "investing the extra"} ends about ${f.money(diff)} ahead. Prepaying is a guaranteed ${f.pct(v.loanRate)} return that clears the debt ${spanEn(x.monthsSaved)} early and saves ${f.money(x.interestSaved)} of interest; investing assumes ${f.pct(v.investmentReturn)} a year, which is not guaranteed.`, `${v.termYears} 年后，${prepay ? "提前还贷" : "拿去投资"}约多出 ${f.money(diff)}。提前还贷相当于稳拿 ${f.pct(v.loanRate)} 的回报，提前 ${spanZh(x.monthsSaved)}还清、省利息 ${f.money(x.interestSaved)}；投资则假设年化 ${f.pct(v.investmentReturn)}，并不保证。`);
    },
    chart: v => { const y = payoffVsInvest(v.loanBalance, v.loanRate, v.termYears, v.extraMonthly, v.investmentReturn).yearly; return { x: [0, ...y.map(r => Math.round(r.year * 10) / 10)], xLabel: "Year", zero: true, series: [{ label: "Prepay", values: [-v.loanBalance, ...y.map(r => r.prepay)], tone: "accent" }, { label: "Invest", values: [-v.loanBalance, ...y.map(r => r.invest)], tone: "text", dashed: true }] }; },
  },
  runway: {
    fields: [money("cash", "Cash balance", 500000), money("monthlyRevenue", "Monthly revenue", 50000), money("monthlyExpenses", "Monthly expenses", 80000), pctField("monthlyGrowth", "Monthly growth %", 3), pctField("expenseGrowth", "Monthly expense growth %", 0)],
    calculate: (v, f = plainFmt) => { const x = runwayNumbers(v); return [row("monthlyBurn", "Current monthly burn", f.money(v.monthlyExpenses - v.monthlyRevenue)), row("runway", "Runway", x.ranOut ? `${x.fullMonths} months` : "20+ years"), row("defaultAlive", "Default alive?", x.alive ? "Default alive" : "Default dead"), row("breakEvenMonth", "Break-even month", x.breakEvenMonth ? `${x.breakEvenMonth} months` : "—"), row("annualRevenue", "Annualized revenue", f.money(v.monthlyRevenue * 12))]; },
    headline: (v, f, lang) => {
      const x = runwayNumbers(v);
      if (!x.ranOut) return say(lang, `Default alive: at ${f.pct(v.monthlyGrowth)} monthly growth, revenue covers expenses ${x.breakEvenMonth <= 1 ? "already" : `in month ${x.breakEvenMonth}`} and cash never runs out (lowest balance ${f.money(Math.min(...x.path))}).`, `默认存活：按每月 ${f.pct(v.monthlyGrowth)} 的增长，${x.breakEvenMonth <= 1 ? "收入已覆盖支出" : `第 ${x.breakEvenMonth} 个月收入覆盖支出`}，现金不会耗尽（最低 ${f.money(Math.min(...x.path))}）。`);
      const raise = Math.max(0, x.fullMonths - 6);
      return say(lang, `Default dead: cash lasts ${x.fullMonths} months and runs out before revenue catches up. Start fundraising within ${raise} months — or reach break-even by growing faster or cutting the burn.`, `默认死亡：现金只够 ${x.fullMonths} 个月，在收入追上支出之前就会耗尽。建议 ${raise} 个月内开始融资，或提高增长、压缩支出以实现盈亏平衡。`);
    },
    chart: v => { const x = runwayNumbers(v), n = Math.min(60, Math.max(24, x.ranOut ? x.fullMonths + 6 : x.breakEvenMonth + 6)), shown = x.path.slice(0, n + 1); return { x: shown.map((_, i) => i), xLabel: "Month", zero: true, series: [{ label: "Cash", values: shown, tone: "accent" }] }; },
  },
  profit: {
    fields: [money("salePrice", "Sale price", 100), money("productCost", "Product cost", 35), pctField("fees", "Fees %", 8, { min: 0, max: 100 }), money("adCost", "Ad cost / order", 20), money("fixedCosts", "Fixed costs / month", 2000)],
    calculate: (v, f = plainFmt) => { const x = profitNumbers(v); return [row("profitOrder", "Profit / order", f.money(x.profit)), row("margin", "Margin", f.pct(v.salePrice ? x.profit / v.salePrice * 100 : 0)), row("hundredOrders", "100 orders", f.money(x.profit * 100)), row("breakEvenOrders", "Break-even orders / month", Number.isFinite(x.breakEven) ? f.num(x.breakEven) : "Not viable")]; },
    headline: (v, f, lang) => {
      const x = profitNumbers(v);
      if (x.profit <= 0) return say(lang, `Each order loses ${f.money(-x.profit)} after product cost, fees and ads — raise the price or cut the ad cost per order before scaling.`, `扣除成本、手续费和广告后，每单亏 ${f.money(-x.profit)}。先提价或降低单均广告费，再考虑放量。`);
      return say(lang, `Each ${f.money(v.salePrice)} order keeps ${f.money(x.profit)} (${f.pct(x.profit / v.salePrice * 100)} margin). You need ${f.num(x.breakEven)} orders a month to cover ${f.money(v.fixedCosts)} of fixed costs.`, `每卖一单 ${f.money(v.salePrice)} 赚 ${f.money(x.profit)}（利润率 ${f.pct(x.profit / v.salePrice * 100)}）。每月要卖 ${f.num(x.breakEven)} 单才能覆盖 ${f.money(v.fixedCosts)} 的固定成本。`);
    },
    split: v => { const x = profitNumbers(v); return { parts: [{ label: "Product cost", value: v.productCost, tone: "text" }, { label: "Fees", value: x.fees, tone: "muted" }, { label: "Ad cost / order", value: v.adCost, tone: "danger" }, { label: "Profit / order", value: Math.max(0, x.profit), tone: "accent" }] }; },
  },
  roas: {
    fields: [money("salePrice", "Sale price", 100), money("productCost", "Product cost", 35), pctField("fees", "Fees %", 8, { min: 0, max: 100 }), money("variableCost", "Other variable cost", 7), pctField("targetMargin", "Target profit margin %", 10, { min: 0, max: 100 })],
    calculate: (v, f = plainFmt) => { const x = roasNumbers(v); return [row("contributionMargin", "Contribution margin", f.money(x.margin)), row("breakEvenSpend", "Break-even ad spend", f.money(x.margin)), row("breakEvenRoas", "Break-even ROAS", Number.isFinite(x.roas) ? `${x.roas.toFixed(2)}×` : "Not viable"), row("breakEvenAcos", "Break-even ACoS", Number.isFinite(x.roas) ? f.pct(100 / x.roas) : "Not viable"), row("targetRoas", "Target ROAS", Number.isFinite(x.targetRoas) ? `${x.targetRoas.toFixed(2)}×` : "Not viable")]; },
    headline: (v, f, lang) => {
      const x = roasNumbers(v);
      if (!Number.isFinite(x.roas)) return say(lang, `Product cost, fees and other costs already exceed the price, so no ROAS is profitable.`, `成本和费用已经超过售价，任何 ROAS 都不赚钱。`);
      return say(lang, `Below ${x.roas.toFixed(2)}× ROAS (ACoS above ${f.pct(100 / x.roas)}) every sale loses money: you can spend at most ${f.money(x.margin)} on ads per order.` + (Number.isFinite(x.targetRoas) ? ` To keep ${f.pct(v.targetMargin)} profit, aim for ${x.targetRoas.toFixed(2)}×.` : ""), `ROAS 低于 ${x.roas.toFixed(2)}×（ACoS 高于 ${f.pct(100 / x.roas)}）就会亏钱：每单广告费最多 ${f.money(x.margin)}。` + (Number.isFinite(x.targetRoas) ? `想保留 ${f.pct(v.targetMargin)} 的利润，ROAS 要做到 ${x.targetRoas.toFixed(2)}×。` : ""));
    },
    split: v => { const x = roasNumbers(v); return { parts: [{ label: "Product cost", value: v.productCost, tone: "text" }, { label: "Fees", value: x.fees, tone: "muted" }, { label: "Other variable cost", value: v.variableCost, tone: "muted" }, { label: "Break-even ad spend", value: Math.max(0, x.margin), tone: "accent" }] }; },
  },
  percentage: {
    fields: [field("oldValue", "Original value", 80), field("newValue", "New value", 100)],
    calculate: (v, f = plainFmt) => { const change = v.newValue - v.oldValue; return [row("absoluteChange", "Absolute change", f.num(change)), row("percentageChange", "Percentage change", v.oldValue ? f.pct(change / Math.abs(v.oldValue) * 100) : "Undefined"), row("direction", "Direction", change > 0 ? "Increase" : change < 0 ? "Decrease" : "No change"), row("ratio", "New as % of original", v.oldValue ? f.pct(v.newValue / v.oldValue * 100) : "Undefined"), row("reverse", "Change to go back", v.newValue ? f.pct(-change / Math.abs(v.newValue) * 100) : "Undefined")]; },
    headline: (v, f, lang) => {
      if (!v.oldValue) return say(lang, `A percentage change from 0 is undefined — use the absolute change instead.`, `从 0 出发的百分比变化没有定义，请看绝对变化。`);
      const change = v.newValue - v.oldValue, pct = change / Math.abs(v.oldValue) * 100, back = v.newValue ? -change / Math.abs(v.newValue) * 100 : NaN;
      const up = change >= 0, sign = change > 0 ? "+" : "";
      return say(lang, `From ${f.num(v.oldValue)} to ${f.num(v.newValue)} is ${up ? "an increase" : "a decrease"} of ${f.pct(Math.abs(pct))} (${sign}${f.num(change)}).` + (Number.isFinite(back) && change ? ` Going back to ${f.num(v.oldValue)} needs a ${f.pct(Math.abs(back))} ${up ? "decrease" : "increase"}, not ${f.pct(Math.abs(pct))}.` : ""), `从 ${f.num(v.oldValue)} 到 ${f.num(v.newValue)}，${up ? "增加" : "减少"}了 ${f.pct(Math.abs(pct))}（${sign}${f.num(change)}）。` + (Number.isFinite(back) && change ? `要回到 ${f.num(v.oldValue)}，需要${up ? "下降" : "上涨"} ${f.pct(Math.abs(back))}，而不是 ${f.pct(Math.abs(pct))}。` : ""));
    },
  },
  cagr: {
    fields: [money("startingValue", "Starting value", 10000), money("endingValue", "Ending value", 18000), field("years", "Years", 5, { min: .1, step: .1 })],
    calculate: (v, f = plainFmt) => { const rate = cagrRate(v.startingValue, v.endingValue, v.years); return [row("cagr", "CAGR", Number.isFinite(rate) ? f.pct(rate) : "Invalid inputs"), row("totalGrowth", "Total growth", v.startingValue ? f.pct((v.endingValue / v.startingValue - 1) * 100) : "Undefined"), row("doublingTime", "Doubling time (years)", rate > 0 ? f.num(Math.log(2) / Math.log(1 + rate / 100)) : "—")]; },
    headline: (v, f, lang) => {
      const rate = cagrRate(v.startingValue, v.endingValue, v.years);
      if (!Number.isFinite(rate)) return say(lang, `Enter a positive starting value, a non-negative ending value and a positive number of years.`, `请输入正的起始值、非负的结束值和大于 0 的年数。`);
      const total = (v.endingValue / v.startingValue - 1) * 100, dbl = rate > 0 ? Math.log(2) / Math.log(1 + rate / 100) : NaN;
      return say(lang, `Going from ${f.money(v.startingValue)} to ${f.money(v.endingValue)} in ${f.num(v.years)} years is ${f.pct(rate)} a year compounded (${f.pct(total)} in total, or ${f.pct(total / v.years)} a year if you divided simply).` + (Number.isFinite(dbl) ? ` At this rate money doubles every ${f.num(dbl)} years.` : ""), `${f.num(v.years)} 年从 ${f.money(v.startingValue)} 到 ${f.money(v.endingValue)}，复合年增长率 ${f.pct(rate)}（总增长 ${f.pct(total)}；简单平均是每年 ${f.pct(total / v.years)}，会高估）。` + (Number.isFinite(dbl) ? `按这个速度，约 ${f.num(dbl)} 年翻一番。` : ""));
    },
    table: v => { const rate = cagrRate(v.startingValue, v.endingValue, v.years); if (!Number.isFinite(rate) || v.years > 100) return undefined; const n = Math.ceil(v.years); return { file: "cagr-path.csv", columns: [{ label: "Year" }, { label: "Value", money: true }, { label: "Total growth" }], rows: Array.from({ length: n }, (_, i) => { const y = Math.min(i + 1, v.years), value = v.startingValue * (1 + rate / 100) ** y; return [Math.round(y * 10) / 10, value, Math.round((value / v.startingValue - 1) * 10000) / 100]; }) }; },
  },
  marginmarkup: {
    fields: [money("cost", "Cost", 60), money("salePrice", "Sale price", 100), pctField("targetMargin", "Target margin %", 40, { min: 0, max: 99.9 })],
    calculate: (v, f = plainFmt) => { const profit = v.salePrice - v.cost, target = v.targetMargin < 100 ? v.cost / (1 - v.targetMargin / 100) : NaN; return [row("grossProfit", "Gross profit", f.money(profit)), row("grossMargin", "Gross margin", v.salePrice ? f.pct(profit / v.salePrice * 100) : "Undefined"), row("markup", "Markup", v.cost ? f.pct(profit / v.cost * 100) : "Undefined"), row("targetPrice", "Price for target margin", Number.isFinite(target) ? f.money(target) : "Undefined"), row("targetMarkup", "Markup for target margin", Number.isFinite(target) && v.cost ? f.pct((target - v.cost) / v.cost * 100) : "Undefined")]; },
    headline: (v, f, lang) => {
      if (!v.salePrice || !v.cost) return say(lang, `Enter both a cost and a sale price.`, `请同时输入成本和售价。`);
      const profit = v.salePrice - v.cost, m = profit / v.salePrice * 100, mk = profit / v.cost * 100, target = v.cost / (1 - Math.min(99.9, v.targetMargin) / 100);
      return say(lang, `Selling at ${f.money(v.salePrice)} with a ${f.money(v.cost)} cost is a ${f.pct(m)} margin but a ${f.pct(mk)} markup — the same ${f.money(profit)} profit divided by price vs by cost. For a ${f.pct(v.targetMargin)} margin, price at ${f.money(target)}.`, `成本 ${f.money(v.cost)}、售价 ${f.money(v.salePrice)}：毛利率 ${f.pct(m)}，加价率 ${f.pct(mk)}。同样 ${f.money(profit)} 的利润，前者除以售价，后者除以成本。想要 ${f.pct(v.targetMargin)} 的毛利率，售价应定 ${f.money(target)}。`);
    },
    split: v => ({ parts: [{ label: "Cost", value: Math.min(v.cost, v.salePrice), tone: "text" }, { label: "Gross profit", value: Math.max(0, v.salePrice - v.cost), tone: "accent" }] }),
  },
  tax: {
    fields: [money("price", "Price", 100), pctField("taxRate", "Tax rate %", 20, { min: 0, max: 100 })],
    calculate: (v, f = plainFmt) => { const added = v.price * v.taxRate / 100, included = v.price - v.price / (1 + v.taxRate / 100); return [row("priceWithTax", "Price with tax", f.money(v.price + added)), row("taxToAdd", "Tax to add", f.money(added)), row("taxIncluded", "Tax included in price", f.money(included)), row("priceBeforeTax", "Price before included tax", f.money(v.price - included))]; },
    headline: (v, f, lang) => { const added = v.price * v.taxRate / 100, included = v.price - v.price / (1 + v.taxRate / 100); return say(lang, `Adding ${f.pct(v.taxRate)} to ${f.money(v.price)} gives ${f.money(v.price + added)} (${f.money(added)} tax). If ${f.money(v.price)} already includes ${f.pct(v.taxRate)}, the price before tax is ${f.money(v.price - included)} and the tax inside it is ${f.money(included)} — not ${f.money(added)}.`, `${f.money(v.price)} 加 ${f.pct(v.taxRate)} 税后为 ${f.money(v.price + added)}（税额 ${f.money(added)}）。如果 ${f.money(v.price)} 已经含 ${f.pct(v.taxRate)} 的税，未税价是 ${f.money(v.price - included)}，其中税额 ${f.money(included)}，而不是 ${f.money(added)}。`); },
    // Standard rates; reduced rates and local surcharges vary.
    presets: [["SG GST", 9], ["UK VAT", 20], ["DE VAT", 19], ["FR VAT", 20], ["JP", 10], ["AU GST", 10], ["NZ GST", 15], ["IN GST", 18], ["CN VAT", 13], ["CA GST", 5]].map(([label, rate]) => ({ label: `${label} ${rate}%`, values: { taxRate: rate as number } })),
  },
  freelance: {
    fields: [money("incomeGoal", "Annual income goal", 100000), money("annualExpenses", "Annual business expenses", 15000), field("billableHours", "Billable hours / year", 1200, { min: 1 }), pctField("feePercent", "Platform and payment fees %", 10, { min: 0, max: 99 }), pctField("taxRate", "Income tax rate %", 0, { min: 0, max: 99 }), field("projectHours", "Project hours", 40, { min: 0 })],
    calculate: (v, f = plainFmt) => { const x = freelanceNumbers(v); return [row("minimumHourly", "Minimum hourly rate", f.money(x.hourly)), row("postedHourly", "Rate including fees", f.money(x.posted)), row("dayRate", "Eight-hour day rate", f.money(x.posted * 8)), row("projectQuote", "Project quote", f.money(x.project)), row("monthlyTarget", "Monthly revenue target", f.money(x.gross / 12))]; },
    headline: (v, f, lang) => { const x = freelanceNumbers(v); return say(lang, `To take home ${f.money(v.incomeGoal)} after ${v.taxRate ? `${f.pct(v.taxRate)} tax, ` : ""}${f.money(v.annualExpenses)} of expenses and ${f.pct(v.feePercent)} fees, quote at least ${f.money(x.posted)} an hour (${f.money(x.posted * 8)} a day). A ${f.num(v.projectHours)}-hour project is about ${f.money(x.project)}. ${f.num(v.billableHours)} billable hours is about ${f.num(Math.round(v.billableHours / 46))} hours a week over 46 working weeks.`, `想在扣除 ${v.taxRate ? `${f.pct(v.taxRate)} 所得税、` : ""}${f.money(v.annualExpenses)} 业务支出和 ${f.pct(v.feePercent)} 手续费后到手 ${f.money(v.incomeGoal)}，时薪至少报 ${f.money(x.posted)}（日薪 ${f.money(x.posted * 8)}）。一个 ${f.num(v.projectHours)} 小时的项目约报 ${f.money(x.project)}。每年 ${f.num(v.billableHours)} 个可计费小时，按 46 个工作周约每周 ${f.num(Math.round(v.billableHours / 46))} 小时。`); },
  },
};

export const getCalculator = (kind: string) => calculators[kind];
export const initialCalculatorValues = (definition: CalculatorDefinition) => Object.fromEntries(definition.fields.map(item => [item.key, item.defaultValue]));
