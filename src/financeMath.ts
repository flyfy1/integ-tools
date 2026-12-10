// Pure finance maths for the calculators. No DOM, no formatting; imported by
// calculators.ts (browser + static page generation) and tests/finance.test.mjs.

/** Level monthly payment for a fixed-rate loan (standard annuity formula). */
export function monthlyPayment(principal: number, annualPct: number, months: number) {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualPct / 1200;
  return r ? principal * r / (1 - (1 + r) ** -months) : principal / months;
}

export type ScheduleRow = { month: number; payment: number; principal: number; interest: number; balance: number };

/**
 * Month-by-month amortization. `extraMonthly` is added to every payment and
 * `lumpSum` is paid off at month 0 (the payment stays the same, so the term shortens).
 */
export function amortize(principal: number, annualPct: number, months: number, extraMonthly = 0, lumpSum = 0) {
  const pay = monthlyPayment(principal, annualPct, months), r = annualPct / 1200, rows: ScheduleRow[] = [];
  let balance = Math.max(0, principal - Math.max(0, lumpSum)), interest = 0;
  while (balance > 0.005 && rows.length < 1200) {
    const i = balance * r, due = Math.min(balance + i, pay + Math.max(0, extraMonthly));
    if (due <= i) break; // payment never covers the interest
    balance = balance + i - due; interest += i;
    rows.push({ month: rows.length + 1, payment: due, principal: due - i, interest: i, balance: Math.max(0, balance) });
  }
  return { payment: pay, months: rows.length, interest, rows, paidOff: balance <= 0.005 };
}

/** Sum a monthly schedule into calendar-free loan years (year 1 = months 1–12). */
export function yearlySchedule(rows: ScheduleRow[]) {
  const years: { year: number; payment: number; principal: number; interest: number; balance: number }[] = [];
  for (const row of rows) {
    const y = Math.ceil(row.month / 12);
    if (!years[y - 1]) years[y - 1] = { year: y, payment: 0, principal: 0, interest: 0, balance: 0 };
    const target = years[y - 1];
    target.payment += row.payment; target.principal += row.principal; target.interest += row.interest; target.balance = row.balance;
  }
  return years;
}

/** Equal-principal repayment (等额本金): fixed principal each month, falling interest. */
export function equalPrincipal(principal: number, annualPct: number, months: number) {
  if (principal <= 0 || months <= 0) return { first: 0, last: 0, interest: 0 };
  const r = annualPct / 1200, part = principal / months;
  // Interest is paid on the balance before each payment: r * P * (n + (n-1) + ... + 1) / n
  return { first: part + principal * r, last: part + part * r, interest: r * part * months * (months + 1) / 2 };
}

/** Monthly-compounded savings with end-of-month contributions, sampled each year. */
export function growthPath(start: number, monthly: number, annualPct: number, years: number) {
  const r = annualPct / 1200, out: { year: number; contributed: number; balance: number }[] = [{ year: 0, contributed: start, balance: start }];
  let balance = start, contributed = start;
  for (let m = 1; m <= Math.round(years * 12) && m <= 1200 * 12; m++) {
    balance = balance * (1 + r) + monthly; contributed += monthly;
    if (m % 12 === 0) out.push({ year: m / 12, contributed, balance });
  }
  return { balance, contributed, path: out };
}

/** Closed-form future value of a lump sum plus an ordinary annuity (monthly compounding). */
export function futureValue(start: number, monthly: number, annualPct: number, years: number) {
  const r = annualPct / 1200, n = years * 12;
  return r ? start * (1 + r) ** n + monthly * ((1 + r) ** n - 1) / r : start + monthly * n;
}

export function cagr(start: number, end: number, years: number) {
  return start > 0 && end >= 0 && years > 0 ? ((end / start) ** (1 / years) - 1) * 100 : NaN;
}

/** Months until savings reach `target` at an annual (real) return, capped at 100 years. */
export function monthsToTarget(start: number, monthly: number, annualPct: number, target: number) {
  const r = annualPct / 1200, path = [start];
  let balance = start, months = 0;
  while (balance < target && months < 1200) { balance = balance * (1 + r) + monthly; months++; if (months % 12 === 0) path.push(balance); }
  return { months, reached: balance >= target, path };
}

export type RentBuyInput = {
  homePrice: number; monthlyRent: number; years: number; homeGrowth: number;
  downPercent: number; annualRate: number; termYears: number; rentGrowth: number;
  ownCostPercent: number; investReturn: number; closingPercent: number; sellingPercent: number;
};

/**
 * Net-worth comparison in the spirit of the NYT rent-vs-buy calculator: both
 * households start with the same cash (down payment + closing costs) and spend
 * the same each month; whoever's housing costs less invests the difference.
 * Returns the net worth of each if they sold / stopped at the end of every year.
 */
export function rentVsBuy(v: RentBuyInput, horizonYears = v.years) {
  const months = Math.max(1, Math.round(horizonYears * 12)), r = v.investReturn / 1200;
  const loan = v.homePrice * (1 - v.downPercent / 100), termMonths = Math.max(1, Math.round(v.termYears * 12));
  const pay = monthlyPayment(loan, v.annualRate, termMonths), mr = v.annualRate / 1200;
  let balance = loan, value = v.homePrice, rent = v.monthlyRent, rentPaid = 0, interestPaid = 0, ownPaid = 0;
  let renter = v.homePrice * (v.downPercent + v.closingPercent) / 100, buyer = 0;
  const yearly: { year: number; buyer: number; renter: number }[] = [];
  for (let m = 1; m <= months; m++) {
    const interest = balance * mr, mortgage = balance > 0.005 ? Math.min(pay, balance + interest) : 0;
    if (mortgage) interestPaid += interest;
    balance = Math.max(0, balance + interest - mortgage);
    const own = value * v.ownCostPercent / 1200, buyerOut = mortgage + own;
    ownPaid += own; rentPaid += rent;
    renter *= 1 + r; buyer *= 1 + r;
    if (buyerOut > rent) renter += buyerOut - rent; else buyer += rent - buyerOut;
    value *= (1 + v.homeGrowth / 100) ** (1 / 12);
    if (m % 12 === 0) { rent *= 1 + v.rentGrowth / 100; yearly.push({ year: m / 12, buyer: value * (1 - v.sellingPercent / 100) - balance + buyer, renter }); }
  }
  const buyerWorth = value * (1 - v.sellingPercent / 100) - balance + buyer;
  return { buyerWorth, renterWorth: renter, rentPaid, interestPaid, ownPaid, homeValue: value, balance, yearly };
}

/** Monthly rent at which renting and buying end with the same net worth (bisection). */
export function breakEvenRent(v: RentBuyInput) {
  const gap = (rent: number) => { const x = rentVsBuy({ ...v, monthlyRent: rent }); return x.renterWorth - x.buyerWorth; };
  let lo = 0, hi = Math.max(1000, v.homePrice / 5);
  // gap falls as rent rises: the renter has less left over to invest.
  if (gap(lo) <= 0) return 0; // buying wins even at zero rent
  if (gap(hi) > 0) return NaN;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (gap(mid) > 0) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/**
 * Prepay vs invest over the remaining loan term with the same monthly budget:
 * A puts `extra` into the loan, then invests the whole budget once it's paid off;
 * B pays the scheduled amount and invests `extra` every month.
 */
export function payoffVsInvest(balance: number, loanPct: number, years: number, extra: number, investPct: number) {
  const months = Math.max(1, Math.round(years * 12)), pay = monthlyPayment(balance, loanPct, months), lr = loanPct / 1200, ir = investPct / 1200;
  let aLoan = balance, aInv = 0, bLoan = balance, bInv = 0, aInterest = 0, bInterest = 0, aPaidMonth = 0;
  const yearly: { year: number; prepay: number; invest: number }[] = [];
  for (let m = 1; m <= months; m++) {
    const budget = pay + extra;
    // A: prepay
    const ai = aLoan * lr; aInterest += ai; aInv *= 1 + ir;
    if (aLoan > 0.005) { const due = Math.min(aLoan + ai, budget); aLoan = aLoan + ai - due; aInv += budget - due; if (aLoan <= 0.005 && !aPaidMonth) { aLoan = 0; aPaidMonth = m; } }
    else aInv += budget;
    // B: invest the extra
    const bi = bLoan * lr; bInterest += bi; bInv = bInv * (1 + ir) + extra;
    const bDue = Math.min(bLoan + bi, pay); bLoan = Math.max(0, bLoan + bi - bDue);
    if (m % 12 === 0 || m === months) yearly.push({ year: m / 12, prepay: aInv - aLoan, invest: bInv - bLoan });
  }
  return { payment: pay, prepayWorth: aInv - aLoan, investWorth: bInv - bLoan, interestSaved: bInterest - aInterest, monthsSaved: aPaidMonth ? months - aPaidMonth : 0, yearly };
}

/**
 * Startup runway with compounding revenue (and optional expense) growth.
 * `fullMonths` = whole months the cash covers; cash runs out during month fullMonths + 1.
 */
export function runway(cash: number, revenue: number, expenses: number, revenueGrowthPct: number, expenseGrowthPct = 0, maxMonths = 240) {
  let balance = cash, rev = revenue, exp = expenses, breakEvenMonth = 0, fullMonths = maxMonths, ranOut = false;
  const path = [cash];
  for (let m = 1; m <= maxMonths; m++) {
    if (!breakEvenMonth && rev >= exp) breakEvenMonth = m;
    const next = balance + rev - exp;
    if (!ranOut && next < 0) { ranOut = true; fullMonths = m - 1; }
    balance = next; path.push(balance);
    rev *= 1 + revenueGrowthPct / 100; exp *= 1 + expenseGrowthPct / 100;
    if (ranOut && m >= fullMonths + 6) break;
  }
  // Default alive (Paul Graham): revenue catches up with expenses before the cash is gone.
  const alive = !ranOut || (breakEvenMonth > 0 && breakEvenMonth <= fullMonths + 1);
  return { fullMonths, ranOut, breakEvenMonth, alive, path };
}
