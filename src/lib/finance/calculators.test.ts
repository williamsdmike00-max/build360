import { describe, expect, it } from "vitest";
import {
  breakEven,
  cashFlowForecast,
  compareScenarios,
  contributionMargin,
  customerAcquisitionCost,
  customerLifetimeValue,
  endingCashBalance,
  grossMarginPct,
  grossProfit,
  laborCost,
  loanPayment,
  markupPct,
  monthlyRecurringRevenue,
  netRevenue,
  operatingProfit,
  returnOnInvestment,
  startupCosts,
  targetSellingPrice,
} from "./calculators";
import type { CalcResult } from "./decimal";

function value<T>(r: CalcResult<T>): T {
  if (!r.ok) throw new Error(`Expected ok, got ${r.error.code}: ${r.error.message}`);
  return r.value;
}
function errorCode<T>(r: CalcResult<T>) {
  if (r.ok) throw new Error("Expected an error result");
  return r.error.code;
}

describe("decimal precision", () => {
  it("does not suffer from floating point drift", () => {
    // 0.1 + 0.2 style problems: 0.30 revenue, 0.10 cost
    expect(value(grossProfit("0.3", "0.1")).grossProfit).toBe("0.20");
    expect(value(endingCashBalance("0.1", "0.2", "0")).endingCash).toBe("0.30");
  });
  it("accepts formatted strings", () => {
    expect(value(grossProfit("$1,250.50", "250.50")).grossProfit).toBe("1000.00");
  });
});

describe("input validation", () => {
  it("flags missing inputs", () => {
    const r = grossProfit("", 10);
    expect(errorCode(r)).toBe("MISSING_INPUT");
    expect(!r.ok && r.error.field).toBe("Revenue");
    expect(errorCode(grossProfit(undefined, 10))).toBe("MISSING_INPUT");
  });
  it("flags non-numeric inputs", () => {
    expect(errorCode(grossProfit("abc", 10))).toBe("INVALID_INPUT");
  });
  it("rejects negative inputs where they make no sense", () => {
    expect(errorCode(grossProfit(-5, 10))).toBe("NEGATIVE_INPUT");
  });
});

describe("netRevenue", () => {
  it("subtracts refunds, discounts and sales tax", () => {
    expect(value(netRevenue({ grossSales: 10000, refunds: 500, discounts: 250, salesTaxCollected: 800 })).netRevenue).toBe("8450.00");
  });
  it("defaults optional values to zero", () => {
    expect(value(netRevenue({ grossSales: 100 })).netRevenue).toBe("100.00");
  });
});

describe("grossProfit and margins", () => {
  it("computes gross profit and margin", () => {
    expect(value(grossProfit(10000, 6000))).toEqual({ grossProfit: "4000.00", grossMarginPct: "40.00" });
  });
  it("handles zero revenue without dividing by zero", () => {
    const r = grossProfit(0, 100);
    expect(value(r)).toEqual({ grossProfit: "-100.00", grossMarginPct: null });
    expect(r.ok && r.warnings.length).toBeGreaterThan(0);
  });
  it("grossMarginPct errors on zero revenue", () => {
    expect(errorCode(grossMarginPct(0, 0))).toBe("DIVIDE_BY_ZERO");
    expect(value(grossMarginPct(200, 150)).grossMarginPct).toBe("25.00");
  });
  it("operating profit allows a negative gross profit and warns on losses", () => {
    const r = operatingProfit(-100, 50);
    expect(value(r).operatingProfit).toBe("-150.00");
    expect(r.ok && r.warnings).toContain("The business is operating at a loss.");
  });
});

describe("pricing", () => {
  it("computes markup", () => {
    expect(value(markupPct(150, 100)).markupPct).toBe("50.00");
    expect(errorCode(markupPct(150, 0))).toBe("DIVIDE_BY_ZERO");
  });
  it("computes target selling price from target margin", () => {
    // 60 / (1 - 0.40) = 100
    expect(value(targetSellingPrice(60, 40))).toEqual({ sellingPrice: "100.00", markupPct: "66.67" });
    expect(value(targetSellingPrice(10, 0)).sellingPrice).toBe("10.00");
  });
  it("rejects a target margin of 100% or more", () => {
    expect(errorCode(targetSellingPrice(60, 100))).toBe("OUT_OF_RANGE");
  });
  it("computes contribution margin", () => {
    expect(value(contributionMargin(50, 20))).toEqual({ perUnit: "30.00", ratioPct: "60.00" });
  });
});

describe("breakEven", () => {
  it("rounds units up and reports revenue", () => {
    // 10,000 / (50 - 20) = 333.33 -> 334 units
    expect(value(breakEven({ fixedExpenses: 10000, sellingPrice: 50, variableCostPerUnit: 20 }))).toEqual({
      contributionMarginPerUnit: "30.00",
      breakEvenUnits: "334",
      breakEvenUnitsExact: "333.3333",
      breakEvenRevenue: "16700.00",
    });
  });
  it("refuses a zero or negative contribution margin", () => {
    expect(errorCode(breakEven({ fixedExpenses: 1000, sellingPrice: 20, variableCostPerUnit: 20 }))).toBe("NEGATIVE_CONTRIBUTION_MARGIN");
    expect(errorCode(breakEven({ fixedExpenses: 1000, sellingPrice: 10, variableCostPerUnit: 20 }))).toBe("NEGATIVE_CONTRIBUTION_MARGIN");
  });
  it("needs zero units when there are no fixed expenses", () => {
    expect(value(breakEven({ fixedExpenses: 0, sellingPrice: 10, variableCostPerUnit: 4 })).breakEvenUnits).toBe("0");
  });
});

describe("customer metrics", () => {
  it("computes CAC", () => {
    expect(value(customerAcquisitionCost(5000, 40)).cac).toBe("125.00");
    expect(errorCode(customerAcquisitionCost(5000, 0))).toBe("DIVIDE_BY_ZERO");
    expect(errorCode(customerAcquisitionCost(5000, 2.5))).toBe("INVALID_INPUT");
  });
  it("computes lifetime value on a gross margin basis", () => {
    // 80 * 6 * 3 = 1440 revenue, 50% margin = 720
    expect(value(customerLifetimeValue({ averageOrderValue: 80, purchasesPerYear: 6, grossMarginPct: 50, customerLifespanYears: 3 }))).toEqual({
      lifetimeRevenue: "1440.00",
      lifetimeValue: "720.00",
    });
  });
  it("normalizes subscriptions to MRR", () => {
    const r = monthlyRecurringRevenue([
      { price: 30, interval: "month", quantity: 10 }, // 300
      { price: 1200, interval: "year", quantity: 2 }, // 200
      { price: 90, interval: "quarter" }, // 30
      { price: 12, interval: "week" }, // 52
    ]);
    expect(value(r)).toEqual({ mrr: "582.00", arr: "6984.00" });
  });
  it("returns zero MRR for no subscriptions", () => {
    expect(value(monthlyRecurringRevenue([])).mrr).toBe("0.00");
  });
});

describe("investment and financing", () => {
  it("computes ROI including losses", () => {
    expect(value(returnOnInvestment(2500, 10000)).roiPct).toBe("25.00");
    expect(value(returnOnInvestment(-1000, 10000)).roiPct).toBe("-10.00");
    expect(errorCode(returnOnInvestment(100, 0))).toBe("DIVIDE_BY_ZERO");
  });
  it("computes an amortized loan payment", () => {
    // $25,000 at 7% for 60 months = $495.03/month (standard amortization)
    expect(value(loanPayment({ principal: 25000, annualRatePct: 7, termMonths: 60 })).monthlyPayment).toBe("495.03");
  });
  it("handles zero-interest loans", () => {
    expect(value(loanPayment({ principal: 1200, annualRatePct: 0, termMonths: 12 }))).toEqual({
      monthlyPayment: "100.00",
      totalPaid: "1200.00",
      totalInterest: "0.00",
    });
  });
  it("rejects a zero or fractional term", () => {
    expect(errorCode(loanPayment({ principal: 1000, annualRatePct: 5, termMonths: 0 }))).toBe("INVALID_INPUT");
    expect(errorCode(loanPayment({ principal: 1000, annualRatePct: 5, termMonths: 1.5 }))).toBe("INVALID_INPUT");
  });
  it("computes fully loaded labor cost", () => {
    expect(value(laborCost({ hourlyRate: 20, hoursPerPeriod: 160, burdenPct: 25 }))).toEqual({
      wages: "3200.00",
      burden: "800.00",
      totalLaborCost: "4000.00",
      loadedHourlyRate: "25.00",
    });
  });
});

describe("cash", () => {
  it("computes ending cash balance", () => {
    expect(value(endingCashBalance(5000, 3000, 4500)).endingCash).toBe("3500.00");
  });
  it("forecasts cash and flags the first negative month", () => {
    const r = cashFlowForecast(1000, [
      { label: "Jan", inflows: 500, outflows: 800 }, // 700
      { label: "Feb", inflows: 200, outflows: 1000 }, // -100
      { label: "Mar", inflows: 900, outflows: 300 }, // 500
    ]);
    const v = value(r);
    expect(v.rows.map((row) => row.endingCash)).toEqual(["700.00", "-100.00", "500.00"]);
    expect(v.rows[1].beginningCash).toBe("700.00");
    expect(v.rows[1].netCashFlow).toBe("-800.00");
    expect(v.firstNegativePeriod).toBe("Feb");
    expect(v.lowestCash).toBe("-100.00");
  });
});

describe("startup costs and scenarios", () => {
  it("adds one-time costs and a cash reserve of recurring costs", () => {
    const r = startupCosts(
      [
        { name: "Equipment", amount: 8000, oneTime: true },
        { name: "Licenses", amount: 500, oneTime: true },
        { name: "Rent", amount: 2000, oneTime: false },
        { name: "Software", amount: 150, oneTime: false },
      ],
      3,
    );
    expect(value(r)).toEqual({ oneTimeTotal: "8500.00", monthlyRecurring: "2150.00", reserve: "6450.00", totalCapitalNeeded: "14950.00" });
  });
  it("compares three scenarios and warns when the conservative case loses money", () => {
    const base = { sellingPrice: 50, variableCostPerUnit: 20, monthlyFixedExpenses: 6000 };
    const r = compareScenarios({
      conservative: { ...base, monthlyUnits: 150 },
      expected: { ...base, monthlyUnits: 250 },
      optimistic: { ...base, monthlyUnits: 400 },
    });
    const v = value(r);
    expect(v.conservative.operatingProfit).toBe("-1500.00");
    expect(v.expected.operatingProfit).toBe("1500.00");
    expect(v.optimistic.revenue).toBe("20000.00");
    expect(r.ok && r.warnings.length).toBe(1);
  });
});
