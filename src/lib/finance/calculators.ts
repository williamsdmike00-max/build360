/**
 * Deterministic financial calculators for BUILD360.
 *
 * Every function:
 *  - uses decimal arithmetic (never floating point) for money,
 *  - validates its inputs and returns a CalcResult instead of throwing,
 *  - returns money as strings rounded to cents and percentages rounded to 2 dp.
 *
 * The AI advisor must call these functions for any number it reports.
 */
import { calc, D, fail, money, ok, parse, pct, type CalcResult, type Dec, type NumericInput } from "./decimal";

const HUNDRED = new D(100);

// ---------------------------------------------------------------------------
// Revenue and profit
// ---------------------------------------------------------------------------

export interface NetRevenueInput {
  grossSales: NumericInput;
  refunds?: NumericInput;
  discounts?: NumericInput;
  /** Sales tax collected on behalf of a government. It is a liability, not revenue. */
  salesTaxCollected?: NumericInput;
}

/** Net revenue = Gross sales − Refunds − Discounts − Sales tax collected. */
export function netRevenue(input: NetRevenueInput): CalcResult<{ netRevenue: string }> {
  return calc(() => {
    const gross = parse("Gross sales", input.grossSales);
    const refunds = parse("Refunds", input.refunds ?? 0);
    const discounts = parse("Discounts", input.discounts ?? 0);
    const tax = parse("Sales tax collected", input.salesTaxCollected ?? 0);
    const net = gross.minus(refunds).minus(discounts).minus(tax);
    const warnings = net.isNegative() ? ["Refunds, discounts and tax exceed gross sales."] : [];
    return ok({ netRevenue: money(net) }, warnings);
  });
}

/** Gross profit = Revenue − Cost of goods sold. Margin = Gross profit ÷ Revenue × 100. */
export function grossProfit(
  revenueIn: NumericInput,
  cogsIn: NumericInput,
): CalcResult<{ grossProfit: string; grossMarginPct: string | null }> {
  return calc(() => {
    const revenue = parse("Revenue", revenueIn);
    const cogs = parse("Cost of goods sold", cogsIn);
    const gp = revenue.minus(cogs);
    const warnings: string[] = [];
    let margin: string | null = null;
    if (revenue.isZero()) {
      warnings.push("Gross margin cannot be calculated when revenue is zero.");
    } else {
      margin = pct(gp.div(revenue).times(HUNDRED));
    }
    if (gp.isNegative()) warnings.push("Cost of goods sold is higher than revenue. You lose money on every sale.");
    return ok({ grossProfit: money(gp), grossMarginPct: margin }, warnings);
  });
}

/** Gross profit margin % on its own. Fails when revenue is zero. */
export function grossMarginPct(revenueIn: NumericInput, cogsIn: NumericInput): CalcResult<{ grossMarginPct: string }> {
  return calc(() => {
    const revenue = parse("Revenue", revenueIn);
    const cogs = parse("Cost of goods sold", cogsIn);
    if (revenue.isZero()) return fail("DIVIDE_BY_ZERO", "Gross margin cannot be calculated when revenue is zero.", "revenue");
    return ok({ grossMarginPct: pct(revenue.minus(cogs).div(revenue).times(HUNDRED)) });
  });
}

/** Operating profit = Gross profit − Operating expenses. */
export function operatingProfit(
  grossProfitIn: NumericInput,
  operatingExpensesIn: NumericInput,
): CalcResult<{ operatingProfit: string }> {
  return calc(() => {
    const gp = parse("Gross profit", grossProfitIn, { allowNegative: true });
    const opex = parse("Operating expenses", operatingExpensesIn);
    const op = gp.minus(opex);
    return ok({ operatingProfit: money(op) }, op.isNegative() ? ["The business is operating at a loss."] : []);
  });
}

// ---------------------------------------------------------------------------
// Pricing
// ---------------------------------------------------------------------------

/** Markup % = (Selling price − Cost) ÷ Cost × 100. */
export function markupPct(priceIn: NumericInput, costIn: NumericInput): CalcResult<{ markupPct: string }> {
  return calc(() => {
    const price = parse("Selling price", priceIn);
    const cost = parse("Cost", costIn);
    if (cost.isZero()) return fail("DIVIDE_BY_ZERO", "Markup cannot be calculated when cost is zero.", "cost");
    const m = price.minus(cost).div(cost).times(HUNDRED);
    return ok({ markupPct: pct(m) }, m.isNegative() ? ["Selling price is below cost."] : []);
  });
}

/** Target selling price = Unit cost ÷ (1 − Target gross margin as a decimal). */
export function targetSellingPrice(
  unitCostIn: NumericInput,
  targetMarginPctIn: NumericInput,
): CalcResult<{ sellingPrice: string; markupPct: string | null }> {
  return calc(() => {
    const cost = parse("Unit cost", unitCostIn);
    const marginPct = parse("Target gross margin", targetMarginPctIn);
    if (marginPct.gte(HUNDRED)) {
      return fail("OUT_OF_RANGE", "Target gross margin must be less than 100%.", "targetMarginPct");
    }
    const price = cost.div(new D(1).minus(marginPct.div(HUNDRED)));
    const markup = cost.isZero() ? null : pct(price.minus(cost).div(cost).times(HUNDRED));
    return ok({ sellingPrice: money(price), markupPct: markup });
  });
}

/** Contribution margin per unit = Selling price − Variable cost per unit. */
export function contributionMargin(
  priceIn: NumericInput,
  variableCostIn: NumericInput,
): CalcResult<{ perUnit: string; ratioPct: string | null }> {
  return calc(() => {
    const price = parse("Selling price", priceIn);
    const vc = parse("Variable cost per unit", variableCostIn);
    const cm = price.minus(vc);
    const ratio = price.isZero() ? null : pct(cm.div(price).times(HUNDRED));
    return ok({ perUnit: money(cm), ratioPct: ratio }, cm.lte(0) ? ["Each sale does not cover its own variable cost."] : []);
  });
}

// ---------------------------------------------------------------------------
// Break-even
// ---------------------------------------------------------------------------

export interface BreakEvenInput {
  fixedExpenses: NumericInput;
  sellingPrice: NumericInput;
  variableCostPerUnit: NumericInput;
}

/**
 * Break-even units = Fixed expenses ÷ Contribution margin per unit.
 * Units are rounded UP, because you cannot sell part of a unit.
 */
export function breakEven(input: BreakEvenInput): CalcResult<{
  contributionMarginPerUnit: string;
  breakEvenUnits: string;
  breakEvenUnitsExact: string;
  breakEvenRevenue: string;
}> {
  return calc(() => {
    const fixed = parse("Fixed expenses", input.fixedExpenses);
    const price = parse("Selling price", input.sellingPrice);
    const vc = parse("Variable cost per unit", input.variableCostPerUnit);
    const cm = price.minus(vc);
    if (cm.lte(0)) {
      return fail(
        "NEGATIVE_CONTRIBUTION_MARGIN",
        "Your price does not cover the variable cost of each unit, so you can never break even. Raise the price or lower the variable cost.",
        "sellingPrice",
      );
    }
    const exact = fixed.div(cm);
    const units = exact.ceil();
    return ok({
      contributionMarginPerUnit: money(cm),
      breakEvenUnits: units.toFixed(0),
      breakEvenUnitsExact: exact.toDecimalPlaces(4).toString(),
      breakEvenRevenue: money(units.times(price)),
    });
  });
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

/** CAC = Applicable sales and marketing expenses ÷ New customers acquired. */
export function customerAcquisitionCost(
  salesAndMarketingIn: NumericInput,
  newCustomersIn: NumericInput,
): CalcResult<{ cac: string }> {
  return calc(() => {
    const spend = parse("Sales and marketing expenses", salesAndMarketingIn);
    const customers = parse("New customers acquired", newCustomersIn);
    if (customers.isZero()) return fail("DIVIDE_BY_ZERO", "CAC cannot be calculated with zero new customers.", "newCustomers");
    if (!customers.isInteger()) return fail("INVALID_INPUT", "New customers must be a whole number.", "newCustomers");
    return ok({ cac: money(spend.div(customers)) });
  });
}

export interface LifetimeValueInput {
  averageOrderValue: NumericInput;
  purchasesPerYear: NumericInput;
  grossMarginPct: NumericInput;
  customerLifespanYears: NumericInput;
}

/** CLV (gross-margin basis) = AOV × Purchases per year × Gross margin × Lifespan in years. */
export function customerLifetimeValue(input: LifetimeValueInput): CalcResult<{ lifetimeRevenue: string; lifetimeValue: string }> {
  return calc(() => {
    const aov = parse("Average order value", input.averageOrderValue);
    const freq = parse("Purchases per year", input.purchasesPerYear);
    const margin = parse("Gross margin", input.grossMarginPct);
    const years = parse("Customer lifespan", input.customerLifespanYears);
    if (margin.gt(HUNDRED)) return fail("OUT_OF_RANGE", "Gross margin cannot exceed 100%.", "grossMarginPct");
    const revenue = aov.times(freq).times(years);
    return ok({ lifetimeRevenue: money(revenue), lifetimeValue: money(revenue.times(margin.div(HUNDRED))) });
  });
}

export type BillingInterval = "week" | "month" | "quarter" | "year";

export interface Subscription {
  price: NumericInput;
  interval: BillingInterval;
  quantity?: NumericInput;
}

const MONTHLY_FACTOR: Record<BillingInterval, Dec> = {
  week: new D(52).div(12),
  month: new D(1),
  quarter: new D(1).div(3),
  year: new D(1).div(12),
};

/** MRR = Sum of normalized recurring monthly subscription revenue. ARR = MRR × 12. */
export function monthlyRecurringRevenue(subscriptions: Subscription[]): CalcResult<{ mrr: string; arr: string }> {
  return calc(() => {
    let total = new D(0);
    subscriptions.forEach((s, i) => {
      const price = parse(`Subscription ${i + 1} price`, s.price);
      const qty = parse(`Subscription ${i + 1} quantity`, s.quantity ?? 1);
      const factor = MONTHLY_FACTOR[s.interval];
      if (!factor) throw new Error(`Unknown billing interval: ${s.interval}`);
      total = total.plus(price.times(qty).times(factor));
    });
    return ok({ mrr: money(total), arr: money(total.times(12)) });
  });
}

// ---------------------------------------------------------------------------
// Investment and financing
// ---------------------------------------------------------------------------

/** ROI % = (Net investment gain ÷ Investment cost) × 100. */
export function returnOnInvestment(netGainIn: NumericInput, investmentCostIn: NumericInput): CalcResult<{ roiPct: string }> {
  return calc(() => {
    const gain = parse("Net investment gain", netGainIn, { allowNegative: true });
    const cost = parse("Investment cost", investmentCostIn);
    if (cost.isZero()) return fail("DIVIDE_BY_ZERO", "ROI cannot be calculated when investment cost is zero.", "investmentCost");
    return ok({ roiPct: pct(gain.div(cost).times(HUNDRED)) });
  });
}

export interface LoanInput {
  principal: NumericInput;
  annualRatePct: NumericInput;
  termMonths: NumericInput;
}

/** Standard amortizing loan payment: P × r ÷ (1 − (1 + r)^−n), with r the monthly rate. */
export function loanPayment(input: LoanInput): CalcResult<{ monthlyPayment: string; totalPaid: string; totalInterest: string }> {
  return calc(() => {
    const p = parse("Loan amount", input.principal);
    const annual = parse("Annual interest rate", input.annualRatePct);
    const n = parse("Term in months", input.termMonths);
    if (n.isZero() || !n.isInteger()) return fail("INVALID_INPUT", "Term must be a whole number of months greater than zero.", "termMonths");
    const r = annual.div(HUNDRED).div(12);
    const payment = r.isZero() ? p.div(n) : p.times(r).div(new D(1).minus(new D(1).plus(r).pow(n.neg())));
    const rounded = payment.toDecimalPlaces(2, D.ROUND_HALF_UP);
    const total = rounded.times(n);
    return ok({ monthlyPayment: money(rounded), totalPaid: money(total), totalInterest: money(total.minus(p)) });
  });
}

export interface LaborCostInput {
  hourlyRate: NumericInput;
  hoursPerPeriod: NumericInput;
  /** Payroll taxes, benefits, insurance etc. as a % of wages. */
  burdenPct?: NumericInput;
}

/** Fully loaded labor cost = Hourly rate × Hours × (1 + Burden %). */
export function laborCost(input: LaborCostInput): CalcResult<{ wages: string; burden: string; totalLaborCost: string; loadedHourlyRate: string }> {
  return calc(() => {
    const rate = parse("Hourly rate", input.hourlyRate);
    const hours = parse("Hours", input.hoursPerPeriod);
    const burdenPct = parse("Labor burden", input.burdenPct ?? 0);
    const wages = rate.times(hours);
    const burden = wages.times(burdenPct.div(HUNDRED));
    return ok({
      wages: money(wages),
      burden: money(burden),
      totalLaborCost: money(wages.plus(burden)),
      loadedHourlyRate: money(rate.times(new D(1).plus(burdenPct.div(HUNDRED)))),
    });
  });
}

// ---------------------------------------------------------------------------
// Cash
// ---------------------------------------------------------------------------

/** Ending cash balance = Beginning cash + Cash inflows − Cash outflows. */
export function endingCashBalance(
  beginningIn: NumericInput,
  inflowsIn: NumericInput,
  outflowsIn: NumericInput,
): CalcResult<{ endingCash: string }> {
  return calc(() => {
    const begin = parse("Beginning cash balance", beginningIn, { allowNegative: true });
    const inflows = parse("Cash inflows", inflowsIn);
    const outflows = parse("Cash outflows", outflowsIn);
    const end = begin.plus(inflows).minus(outflows);
    return ok({ endingCash: money(end) }, end.isNegative() ? ["Cash balance goes negative."] : []);
  });
}

export interface CashFlowPeriod {
  label: string;
  inflows: NumericInput;
  outflows: NumericInput;
}

export interface CashFlowRow {
  label: string;
  beginningCash: string;
  inflows: string;
  outflows: string;
  netCashFlow: string;
  endingCash: string;
}

/**
 * Roll a beginning balance forward through each period.
 * Flags the first period where cash goes negative and the lowest balance.
 */
export function cashFlowForecast(
  beginningIn: NumericInput,
  periods: CashFlowPeriod[],
): CalcResult<{ rows: CashFlowRow[]; lowestCash: string; firstNegativePeriod: string | null }> {
  return calc(() => {
    let balance = parse("Beginning cash balance", beginningIn, { allowNegative: true });
    let lowest = balance;
    let firstNegative: string | null = null;
    const rows: CashFlowRow[] = periods.map((p) => {
      const inflows = parse(`${p.label} inflows`, p.inflows);
      const outflows = parse(`${p.label} outflows`, p.outflows);
      const begin = balance;
      balance = begin.plus(inflows).minus(outflows);
      if (balance.lt(lowest)) lowest = balance;
      if (balance.isNegative() && !balance.isZero() && firstNegative === null) firstNegative = p.label;
      return {
        label: p.label,
        beginningCash: money(begin),
        inflows: money(inflows),
        outflows: money(outflows),
        netCashFlow: money(inflows.minus(outflows)),
        endingCash: money(balance),
      };
    });
    const warnings = firstNegative ? [`You run out of cash in ${firstNegative}.`] : [];
    return ok({ rows, lowestCash: money(lowest), firstNegativePeriod: firstNegative }, warnings);
  });
}

// ---------------------------------------------------------------------------
// Startup costs and scenarios
// ---------------------------------------------------------------------------

export interface CostItem {
  name: string;
  amount: NumericInput;
  oneTime: boolean;
}

/** Startup cost calculator: one-time costs + N months of recurring costs as a cash reserve. */
export function startupCosts(
  items: CostItem[],
  reserveMonthsIn: NumericInput = 3,
): CalcResult<{ oneTimeTotal: string; monthlyRecurring: string; reserve: string; totalCapitalNeeded: string }> {
  return calc(() => {
    const reserveMonths = parse("Reserve months", reserveMonthsIn);
    let oneTime = new D(0);
    let monthly = new D(0);
    for (const item of items) {
      const amt = parse(item.name || "Cost item", item.amount);
      if (item.oneTime) oneTime = oneTime.plus(amt);
      else monthly = monthly.plus(amt);
    }
    const reserve = monthly.times(reserveMonths);
    return ok({
      oneTimeTotal: money(oneTime),
      monthlyRecurring: money(monthly),
      reserve: money(reserve),
      totalCapitalNeeded: money(oneTime.plus(reserve)),
    });
  });
}

export interface ScenarioInput {
  monthlyUnits: NumericInput;
  sellingPrice: NumericInput;
  variableCostPerUnit: NumericInput;
  monthlyFixedExpenses: NumericInput;
}

export interface ScenarioResult {
  revenue: string;
  variableCosts: string;
  grossProfit: string;
  operatingProfit: string;
}

function runScenario(s: ScenarioInput): ScenarioResult {
  const units = parse("Monthly units", s.monthlyUnits);
  const price = parse("Selling price", s.sellingPrice);
  const vc = parse("Variable cost per unit", s.variableCostPerUnit);
  const fixed = parse("Monthly fixed expenses", s.monthlyFixedExpenses);
  const revenue = units.times(price);
  const variable = units.times(vc);
  const gp = revenue.minus(variable);
  return {
    revenue: money(revenue),
    variableCosts: money(variable),
    grossProfit: money(gp),
    operatingProfit: money(gp.minus(fixed)),
  };
}

/** Compare conservative, expected and optimistic monthly scenarios side by side. */
export function compareScenarios(scenarios: {
  conservative: ScenarioInput;
  expected: ScenarioInput;
  optimistic: ScenarioInput;
}): CalcResult<Record<"conservative" | "expected" | "optimistic", ScenarioResult>> {
  return calc(() => {
    const result = {
      conservative: runScenario(scenarios.conservative),
      expected: runScenario(scenarios.expected),
      optimistic: runScenario(scenarios.optimistic),
    };
    const warnings = new D(result.conservative.operatingProfit).isNegative()
      ? ["The conservative scenario loses money. Plan how you would cover that gap."]
      : [];
    return ok(result, warnings);
  });
}
