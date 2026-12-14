"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import {
  breakEven,
  cashFlowForecast,
  compareScenarios,
  customerAcquisitionCost,
  customerLifetimeValue,
  grossProfit,
  loanPayment,
  markupPct,
  operatingProfit,
  startupCosts,
  targetSellingPrice,
} from "@/lib/finance/calculators";
import { D, formatMoney, type CalcResult } from "@/lib/finance/decimal";

type Fields = Record<string, string>;

function useFields(prefix: string, initial: Fields) {
  const [fields, setFields] = useState(initial);
  const bind = (name: string) => ({
    id: `${prefix}-${name}`,
    inputMode: "decimal" as const,
    value: fields[name] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setFields((f) => ({ ...f, [name]: e.target.value })),
  });
  return { fields, bind };
}

function Field({ label, hint, ...input }: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement> & { id: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={input.id}>{label}</Label>
      <Input {...input} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-t border-rule pt-3">
      <p className="kicker">{label}</p>
      <p className="num mt-2 text-2xl">{value}</p>
    </div>
  );
}

function Results<T>({ result, children }: { result: CalcResult<T>; children: (v: T) => React.ReactNode }) {
  return (
    <div aria-live="polite" className="space-y-3">
      {result.ok ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children(result.value)}</div>
          {result.warnings.map((w) => (
            <Alert key={w} tone="warning">{w}</Alert>
          ))}
        </>
      ) : (
        <Alert tone={result.error.code === "MISSING_INPUT" ? "info" : "error"}>{result.error.message}</Alert>
      )}
    </div>
  );
}

function Calc({ id, title, formula, children }: { id: string; title: string; formula: string; children: React.ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-24 border-rule">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription className="font-mono text-[11px] leading-relaxed">{formula}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">{children}</CardContent>
    </Card>
  );
}

export function CalculatorsPanel({ currency }: { currency: string }) {
  const m = (v: string) => formatMoney(v, currency);

  const be = useFields("be", { fixed: "", price: "", variable: "" });
  const pricing = useFields("pricing", { cost: "", margin: "50", price: "" });
  const profit = useFields("profit", { revenue: "", cogs: "", opex: "" });
  const cash = useFields("cash", { start: "", inflow: "", outflow: "", growth: "0", months: "12" });
  const loan = useFields("loan", { principal: "", rate: "", term: "60" });
  const cust = useFields("cust", { spend: "", newCustomers: "", aov: "", freq: "", margin: "", years: "" });
  const startup = useFields("startup", { equipment: "", licenses: "", inventory: "", other: "", rent: "", payroll: "", software: "", reserve: "3" });
  const scen = useFields("scen", { price: "", variable: "", fixed: "", low: "", mid: "", high: "" });

  const beResult = breakEven({ fixedExpenses: be.fields.fixed, sellingPrice: be.fields.price, variableCostPerUnit: be.fields.variable });
  const targetResult = targetSellingPrice(pricing.fields.cost, pricing.fields.margin);
  const markupResult = markupPct(pricing.fields.price, pricing.fields.cost);
  const gpResult = grossProfit(profit.fields.revenue, profit.fields.cogs);
  const opResult = gpResult.ok ? operatingProfit(gpResult.value.grossProfit, profit.fields.opex) : gpResult;
  const loanResult = loanPayment({ principal: loan.fields.principal, annualRatePct: loan.fields.rate, termMonths: loan.fields.term });
  const cacResult = customerAcquisitionCost(cust.fields.spend, cust.fields.newCustomers);
  const clvResult = customerLifetimeValue({
    averageOrderValue: cust.fields.aov,
    purchasesPerYear: cust.fields.freq,
    grossMarginPct: cust.fields.margin,
    customerLifespanYears: cust.fields.years,
  });
  const s = startup.fields;
  const startupResult = startupCosts(
    [
      { name: "Equipment", amount: s.equipment || "0", oneTime: true },
      { name: "Licenses and permits", amount: s.licenses || "0", oneTime: true },
      { name: "Starting inventory", amount: s.inventory || "0", oneTime: true },
      { name: "Other one-time costs", amount: s.other || "0", oneTime: true },
      { name: "Rent", amount: s.rent || "0", oneTime: false },
      { name: "Payroll", amount: s.payroll || "0", oneTime: false },
      { name: "Software and utilities", amount: s.software || "0", oneTime: false },
    ],
    s.reserve,
  );
  const sc = scen.fields;
  const base = { sellingPrice: sc.price, variableCostPerUnit: sc.variable, monthlyFixedExpenses: sc.fixed };
  const scenResult = compareScenarios({
    conservative: { ...base, monthlyUnits: sc.low },
    expected: { ...base, monthlyUnits: sc.mid },
    optimistic: { ...base, monthlyUnits: sc.high },
  });

  // Build the cash flow periods from simple inputs (inflows grow by a monthly %).
  const months = Math.min(Math.max(parseInt(cash.fields.months || "12", 10) || 12, 1), 60);
  let cashResult: ReturnType<typeof cashFlowForecast>;
  try {
    const growth = new D(cash.fields.growth || "0").div(100).plus(1);
    const inflow0 = cash.fields.inflow === "" ? null : new D(cash.fields.inflow.replace(/[$,]/g, ""));
    const periods = Array.from({ length: months }, (_, i) => ({
      label: `Month ${i + 1}`,
      inflows: inflow0 === null ? "" : inflow0.times(growth.pow(i)).toFixed(2),
      outflows: cash.fields.outflow,
    }));
    cashResult = cashFlowForecast(cash.fields.start, periods);
  } catch {
    cashResult = { ok: false, error: { code: "INVALID_INPUT", message: "Enter numbers only." } };
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Calc id="break-even" title="Break-even calculator" formula="Break-even units = Fixed expenses ÷ (Price − Variable cost per unit)">
        <div className="grid items-end gap-3 sm:grid-cols-3">
          <Field label="Monthly fixed expenses" {...be.bind("fixed")} />
          <Field label="Selling price per unit" {...be.bind("price")} />
          <Field label="Variable cost per unit" {...be.bind("variable")} />
        </div>
        <Results result={beResult}>
          {(v) => (
            <>
              <Stat label="Units to break even" value={v.breakEvenUnits} />
              <Stat label="Revenue to break even" value={m(v.breakEvenRevenue)} />
              <Stat label="Contribution per unit" value={m(v.contributionMarginPerUnit)} />
            </>
          )}
        </Results>
      </Calc>

      <Calc id="pricing" title="Pricing and markup" formula="Target price = Unit cost ÷ (1 − Target margin)   ·   Markup = (Price − Cost) ÷ Cost">
        <div className="grid items-end gap-3 sm:grid-cols-3">
          <Field label="Unit cost" {...pricing.bind("cost")} />
          <Field label="Target gross margin %" {...pricing.bind("margin")} />
          <Field label="Your current price (optional)" {...pricing.bind("price")} />
        </div>
        <Results result={targetResult}>
          {(v) => (
            <>
              <Stat label="Price for target margin" value={m(v.sellingPrice)} />
              {v.markupPct && <Stat label="Equivalent markup" value={`${v.markupPct}%`} />}
              {pricing.fields.price && markupResult.ok && <Stat label="Your current markup" value={`${markupResult.value.markupPct}%`} />}
            </>
          )}
        </Results>
      </Calc>

      <Calc id="profit" title="Profit and margin" formula="Gross profit = Revenue − COGS   ·   Operating profit = Gross profit − Operating expenses">
        <div className="grid items-end gap-3 sm:grid-cols-3">
          <Field label="Revenue" {...profit.bind("revenue")} />
          <Field label="Cost of goods sold" {...profit.bind("cogs")} />
          <Field label="Operating expenses" {...profit.bind("opex")} />
        </div>
        <Results result={gpResult}>
          {(v) => (
            <>
              <Stat label="Gross profit" value={m(v.grossProfit)} />
              <Stat label="Gross margin" value={v.grossMarginPct ? `${v.grossMarginPct}%` : "n/a"} />
              {opResult.ok && "operatingProfit" in opResult.value && <Stat label="Operating profit" value={m(opResult.value.operatingProfit)} />}
            </>
          )}
        </Results>
      </Calc>

      <Calc id="startup" title="Startup cost calculator" formula="Capital needed = One-time costs + (Monthly costs × Reserve months)">
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4">
          <Field label="Equipment" {...startup.bind("equipment")} />
          <Field label="Licenses and permits" {...startup.bind("licenses")} />
          <Field label="Starting inventory" {...startup.bind("inventory")} />
          <Field label="Other one-time" {...startup.bind("other")} />
          <Field label="Monthly rent" {...startup.bind("rent")} />
          <Field label="Monthly payroll" {...startup.bind("payroll")} />
          <Field label="Monthly software etc." {...startup.bind("software")} />
          <Field label="Months of reserve" {...startup.bind("reserve")} />
        </div>
        <Results result={startupResult}>
          {(v) => (
            <>
              <Stat label="One-time costs" value={m(v.oneTimeTotal)} />
              <Stat label="Cash reserve" value={m(v.reserve)} />
              <Stat label="Total capital needed" value={m(v.totalCapitalNeeded)} />
            </>
          )}
        </Results>
      </Calc>

      <Calc id="cash-flow" title="Cash flow forecast" formula="Ending cash = Beginning cash + Cash inflows − Cash outflows">
        <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
          <Field label="Cash today" {...cash.bind("start")} />
          <Field label="Monthly cash in" {...cash.bind("inflow")} />
          <Field label="Monthly cash out" {...cash.bind("outflow")} />
          <Field label="Cash-in growth %/mo" {...cash.bind("growth")} />
          <Field label="Months (1–60)" {...cash.bind("months")} />
        </div>
        <div aria-live="polite" className="space-y-3">
          {cashResult.ok ? (
            <>
              <div className="h-64 w-full" role="img" aria-label={`Cash balance over ${months} months. Lowest balance ${m(cashResult.value.lowestCash)}.`}>
                <ResponsiveContainer>
                  <AreaChart data={cashResult.value.rows.map((r, i) => ({ month: i + 1, cash: Number(r.endingCash) }))}>
                    <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={11} fontFamily="var(--font-mono)" />
                    <YAxis stroke="var(--muted-foreground)" fontSize={11} fontFamily="var(--font-mono)" width={70} tickFormatter={(v) => formatMoney(v, currency).replace(/\.00$/, "")} />
                    <Tooltip formatter={(v) => [m(String(v)), "Ending cash"]} labelFormatter={(l) => `Month ${l}`} />
                    <ReferenceLine y={0} stroke="var(--destructive)" />
                    <Area type="linear" dataKey="cash" stroke="var(--foreground)" strokeWidth={1.5} fill="var(--gold)" fillOpacity={0.12} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Stat label="Ending cash" value={m(cashResult.value.rows.at(-1)?.endingCash ?? "0")} />
                <Stat label="Lowest balance" value={m(cashResult.value.lowestCash)} />
              </div>
              {cashResult.warnings.map((w) => (
                <Alert key={w} tone="warning">{w}</Alert>
              ))}
              <p className="text-xs text-muted-foreground">This is a cash view, not accounting profit. Timing of payments matters.</p>
            </>
          ) : (
            <Alert tone={cashResult.error.code === "MISSING_INPUT" ? "info" : "error"}>{cashResult.error.message}</Alert>
          )}
        </div>
      </Calc>

      <Calc id="scenarios" title="Scenario comparison" formula="Operating profit = Units × (Price − Variable cost) − Fixed expenses">
        <div className="grid items-end gap-3 sm:grid-cols-3">
          <Field label="Selling price" {...scen.bind("price")} />
          <Field label="Variable cost per unit" {...scen.bind("variable")} />
          <Field label="Monthly fixed expenses" {...scen.bind("fixed")} />
          <Field label="Conservative units/mo" {...scen.bind("low")} />
          <Field label="Expected units/mo" {...scen.bind("mid")} />
          <Field label="Optimistic units/mo" {...scen.bind("high")} />
        </div>
        <Results result={scenResult}>
          {(v) => (
            <>
              <Stat label="Conservative profit" value={m(v.conservative.operatingProfit)} />
              <Stat label="Expected profit" value={m(v.expected.operatingProfit)} />
              <Stat label="Optimistic profit" value={m(v.optimistic.operatingProfit)} />
            </>
          )}
        </Results>
      </Calc>

      <Calc id="customers" title="Customer acquisition cost and lifetime value" formula="CAC = Marketing spend ÷ New customers   ·   CLV = Order value × Orders/yr × Margin × Years">
        <div className="grid items-end gap-3 sm:grid-cols-3">
          <Field label="Sales and marketing spend" {...cust.bind("spend")} />
          <Field label="New customers acquired" {...cust.bind("newCustomers")} />
          <Field label="Average order value" {...cust.bind("aov")} />
          <Field label="Orders per year" {...cust.bind("freq")} />
          <Field label="Gross margin %" {...cust.bind("margin")} />
          <Field label="Years as a customer" {...cust.bind("years")} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Results result={cacResult}>{(v) => <Stat label="Cost to acquire a customer" value={m(v.cac)} />}</Results>
          <Results result={clvResult}>{(v) => <Stat label="Customer lifetime value" value={m(v.lifetimeValue)} />}</Results>
        </div>
        {cacResult.ok && clvResult.ok && !new D(cacResult.value.cac).isZero() && (
          <p className="text-sm">
            LTV to CAC ratio:{" "}
            <strong>{new D(clvResult.value.lifetimeValue).div(cacResult.value.cac).toDecimalPlaces(1).toString()} : 1</strong>
          </p>
        )}
      </Calc>

      <Calc id="loan" title="Loan payment calculator" formula="Payment = P × r ÷ (1 − (1 + r)^−n)">
        <div className="grid items-end gap-3 sm:grid-cols-3">
          <Field label="Loan amount" {...loan.bind("principal")} />
          <Field label="Annual interest rate %" {...loan.bind("rate")} />
          <Field label="Term in months" {...loan.bind("term")} />
        </div>
        <Results result={loanResult}>
          {(v) => (
            <>
              <Stat label="Monthly payment" value={m(v.monthlyPayment)} />
              <Stat label="Total interest" value={m(v.totalInterest)} />
              <Stat label="Total paid" value={m(v.totalPaid)} />
            </>
          )}
        </Results>
      </Calc>
    </div>
  );
}
