import test from "node:test";
import assert from "node:assert/strict";
import { amortize, breakEvenRent, cagr, equalPrincipal, growthPath, monthlyPayment, payoffVsInvest, rentVsBuy, runway, yearlySchedule } from "../src/financeMath.ts";
import { calculators, getCalculator, initialCalculatorValues } from "../src/calculators.ts";
import { locales } from "../src/i18n.ts";
import { translateField } from "../src/toolLocales.ts";

// Reference values are published figures or closed forms written out here, not the code under test.
const near = (actual, expected, tol = 0.01, msg) => assert.ok(Math.abs(actual - expected) <= tol, `${msg ?? ""} expected ${expected}, got ${actual}`);
const annuity = (P, annual, n) => { const r = annual / 1200; return P * r / (1 - (1 + r) ** -n); };
const results = (kind, overrides = {}) => { const d = getCalculator(kind); return Object.fromEntries(d.calculate({ ...initialCalculatorValues(d), ...overrides }).map(r => [r.key, r.value])); };
const num = s => Number(String(s).replace(/[^0-9.-]/g, ""));

test("mortgage payment matches published amortization figures", () => {
  near(monthlyPayment(200000, 6, 360), 1199.10, 0.005, "$200k at 6% for 30 years");
  near(monthlyPayment(400000, 4, 360), 1909.66, 0.005, "$400k at 4% for 30 years");
  near(monthlyPayment(400000, 4, 360), annuity(400000, 4, 360), 1e-9);
  near(monthlyPayment(120000, 0, 120), 1000, 1e-9, "zero rate");
  const s = amortize(400000, 4, 360);
  assert.equal(s.months, 360);
  near(s.interest, annuity(400000, 4, 360) * 360 - 400000, 0.01, "total interest");
  near(s.rows.reduce((a, r) => a + r.principal, 0), 400000, 0.01, "principal repaid");
  near(s.rows.at(-1).balance, 0, 0.01, "final balance");
  near(s.rows[0].interest, 400000 * 0.04 / 12, 1e-9, "first month interest");
  const years = yearlySchedule(s.rows);
  assert.equal(years.length, 30);
  near(years.reduce((a, y) => a + y.interest, 0), s.interest, 0.01);
  const r = results("mortgage");
  assert.equal(r.monthlyPayment, "1,909.66");
  assert.equal(r.totalInterest, "287,478.03");
});

test("equal-principal repayment matches a published 等额本金 example", () => {
  // 1,000,000 over 30 years at 3.1%: first payment ≈ 5,361 vs ≈ 4,270 level payment (lzw.me/x/mortgage-calc).
  const ep = equalPrincipal(1000000, 3.1, 360);
  near(ep.first, 1000000 / 360 + 1000000 * 0.031 / 12, 1e-6);
  near(ep.first, 5361.11, 0.01);
  near(monthlyPayment(1000000, 3.1, 360), 4270.2, 0.5);
  near(ep.interest, 1000000 * 0.031 / 12 * 361 / 2, 1e-6, "sum of interest on a straight-line balance");
});

test("extra payments shorten the loan by the closed-form number of months", () => {
  const P = 400000, r = 0.04 / 12, pay = annuity(P, 4, 300) + 500;
  const expected = Math.ceil(-Math.log(1 - r * P / pay) / Math.log(1 + r));
  const fast = amortize(P, 4, 300, 500);
  assert.equal(fast.months, expected);
  near(fast.rows.reduce((a, x) => a + x.principal, 0), P, 0.01);
  const lump = amortize(P, 4, 300, 0, 100000);
  assert.equal(lump.months, Math.ceil(-Math.log(1 - r * 300000 / annuity(P, 4, 300)) / Math.log(1 + r)));
  const res = results("prepayment", { lumpSum: 0 });
  assert.equal(res.newPayoff, `${expected} months`);
  assert.equal(num(res.monthsSaved), 300 - expected);
});

test("compound growth equals the future-value formula", () => {
  const r = 0.07 / 12, n = 240, fv = 10000 * (1 + r) ** n + 500 * ((1 + r) ** n - 1) / r;
  const g = growthPath(10000, 500, 7, 20);
  near(g.balance, fv, 1e-6);
  near(g.balance, 300850.72, 0.01);
  assert.equal(g.path.length, 21);
  assert.equal(g.contributed, 10000 + 500 * 240);
  assert.equal(results("compound").futureValue, "300,850.72");
});

test("CAGR, doubling time and the CAGR path", () => {
  near(cagr(10000, 18000, 5), (1.8 ** 0.2 - 1) * 100, 1e-9);
  near(cagr(10000, 18000, 5), 12.4746, 0.0001);
  assert.ok(Number.isNaN(cagr(0, 100, 5)));
  const r = results("cagr");
  assert.equal(r.cagr, "12.47%");
  near(num(r.doublingTime), Math.log(2) / Math.log(1.124746), 0.005);
  const t = getCalculator("cagr").table(initialCalculatorValues(getCalculator("cagr")));
  near(t.rows.at(-1)[1], 18000, 1e-6, "path ends at the ending value");
});

test("percentage change, margin/markup, VAT and ROAS reference cases", () => {
  const p = results("percentage");
  assert.equal(p.percentageChange, "25%");
  assert.equal(p.reverse, "-20%");
  assert.equal(p.ratio, "125%");
  assert.match(getCalculator("percentage").calculate({ oldValue: 80, newValue: 100 })[1].value, /25%/);
  const m = results("marginmarkup");
  assert.equal(m.grossMargin, "40%");
  assert.equal(m.markup, "66.67%");
  assert.equal(m.targetPrice, "100");
  assert.equal(results("marginmarkup", { targetMargin: 50 }).targetPrice, "120");
  const v = results("tax");
  assert.equal(v.priceWithTax, "120");
  assert.equal(v.taxIncluded, "16.67");
  assert.equal(v.priceBeforeTax, "83.33");
  const s = results("roas");
  assert.equal(s.contributionMargin, "50");
  assert.equal(s.breakEvenRoas, "2.00×");
  assert.equal(s.breakEvenAcos, "50%");
  assert.equal(s.targetRoas, "2.50×");
  assert.equal(results("profit").breakEvenOrders, String(Math.ceil(2000 / (100 - 35 - 8 - 20))));
});

test("runway counts whole months covered and detects default alive", () => {
  const flat = runway(500000, 50000, 80000, 0);
  assert.equal(flat.fullMonths, 16, "500k / 30k = 16.7 months");
  assert.equal(flat.alive, false);
  const growing = runway(500000, 50000, 80000, 3);
  assert.equal(growing.ranOut, false);
  assert.equal(growing.breakEvenMonth, Math.ceil(Math.log(80000 / 50000) / Math.log(1.03)) + 1);
  assert.equal(growing.alive, true);
  assert.equal(results("runway", { monthlyGrowth: 0 }).runway, "16 months");
});

test("FIRE uses the entered return and reports unreachable targets", () => {
  const zero = results("fire", { annualReturn: 0 });
  assert.equal(zero.fireTarget, "1,500,000");
  assert.equal(zero.estimatedTime, `${Math.floor(540 / 12)}y ${540 % 12}m`, "(1.5M - 150k) / 2.5k = 540 months");
  assert.notEqual(results("fire", { annualReturn: 7 }).estimatedTime, results("fire", { annualReturn: 3 }).estimatedTime);
  assert.equal(results("fire", { monthlySavings: 0, annualReturn: 0 }).estimatedTime, "100+ years");
  // The chart ends at the age the target is reached (35 + 540 / 12 = 80), not a year later.
  const d = getCalculator("fire"), chart = d.chart({ ...initialCalculatorValues(d), annualReturn: 0, monthlySavings: 2400 });
  near(chart.x.at(-1), Math.round((35 + Math.ceil(1350000 / 2400) / 12) * 10) / 10, 1e-9);
  near(chart.series[0].values.at(-1), 1500000, 1e-6);
});

test("rent vs buy and payoff vs invest are internally consistent", () => {
  // All-cash, no costs, no growth, no returns. Both households have the same budget, so the
  // buyer (no rent) saves the 120 months of rent the renter pays; the renter keeps the cash.
  const flat = { homePrice: 300000, monthlyRent: 1000, years: 10, homeGrowth: 0, downPercent: 100, annualRate: 0, termYears: 30, rentGrowth: 0, ownCostPercent: 0, investReturn: 0, closingPercent: 0, sellingPercent: 0 };
  const x = rentVsBuy(flat);
  near(x.buyerWorth, 300000 + 120 * 1000, 1e-6);
  near(x.renterWorth, 300000, 1e-6);
  near(x.rentPaid, 120000, 1e-6);
  const v = { ...flat, downPercent: 20, annualRate: 4, homeGrowth: 3, rentGrowth: 3, ownCostPercent: 1.5, investReturn: 5, closingPercent: 3, sellingPercent: 6 };
  const be = breakEvenRent(v), at = rentVsBuy({ ...v, monthlyRent: be });
  near(at.buyerWorth, at.renterWorth, 1, "equal net worth at the break-even rent");
  // Same rate on both sides: prepaying and investing end level.
  const same = payoffVsInvest(100000, 5, 15, 1000, 5);
  near(same.prepayWorth, same.investWorth, 1);
  const higher = payoffVsInvest(100000, 5, 15, 1000, 7);
  assert.ok(higher.investWorth > higher.prepayWorth);
  assert.ok(higher.interestSaved > 0 && higher.monthsSaved > 0);
});

test("rental cash flow now pays the mortgage", () => {
  const allCash = results("rental", { downPercent: 100, vacancyPercent: 0 });
  assert.equal(allCash.annualCashFlow, allCash.noi, "no loan: cash flow = NOI");
  assert.equal(allCash.noi, "28,000");
  const levered = results("rental", { vacancyPercent: 0 });
  near(num(levered.annualCashFlow), 28000 - 12 * annuity(400000, 4, 360), 0.01);
});

test("freelance rate grosses up tax, expenses and fees", () => {
  const r = results("freelance", { taxRate: 0 });
  assert.equal(r.minimumHourly, "95.83");
  assert.equal(r.postedHourly, "106.48");
  const taxed = results("freelance", { taxRate: 20 });
  near(num(taxed.minimumHourly), (100000 / 0.8 + 15000) / 1200, 0.005);
});

test("every new calculator label and verdict is translated", () => {
  const extra = new Set(["Default alive", "Default dead", "100+ years", "Year", "Breakdown", "Currency", "More assumptions", "Year-by-year table"]);
  for (const d of Object.values(calculators)) {
    const values = initialCalculatorValues(d);
    for (const label of [d.chart?.(values)?.xLabel, ...(d.chart?.(values)?.series ?? []).map(s => s.label), ...(d.table?.(values)?.columns ?? []).map(c => c.label), ...(d.split?.(values)?.parts ?? []).map(p => p.label)]) if (label) extra.add(label);
  }
  for (const locale of locales.filter(l => l !== "en")) for (const label of extra) assert.notEqual(translateField(label, locale), label, `${locale} missing ${label}`);
  for (const d of Object.values(calculators)) for (const lang of ["en", "zh"]) {
    const plain = { money: String, num: String, pct: n => `${n}%` };
    const text = d.headline?.(initialCalculatorValues(d), plain, lang) ?? "";
    assert.doesNotMatch(text, /NaN|undefined|Infinity/, text);
  }
});
