"use client";

import { useState } from "react";
import { breakEven } from "@/lib/finance/calculators";
import { formatMoney } from "@/lib/finance/decimal";

function Row({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label htmlFor={id} className="flex items-center justify-between gap-4 border-b border-dotted border-input py-3.5 text-[15px]">
      <span>{label}</span>
      <span className="flex items-center font-mono">
        $
        <input
          id={id}
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-24 bg-transparent text-right font-mono outline-none focus-visible:underline focus-visible:decoration-gold focus-visible:underline-offset-4"
        />
      </span>
    </label>
  );
}

/** Live homepage demo powered by the same calculator the app uses. */
export function BreakEvenDemo() {
  const [fixed, setFixed] = useState("2500");
  const [price, setPrice] = useState("25");
  const [variable, setVariable] = useState("9");
  const result = breakEven({ fixedExpenses: fixed, sellingPrice: price, variableCostPerUnit: variable });

  return (
    <div className="border border-rule bg-card p-8">
      <div className="flex items-baseline justify-between border-b border-border pb-3.5">
        <p className="kicker">Break-even · Print shop example</p>
        <p className="kicker text-gold">Try it</p>
      </div>
      <Row id="demo-fixed" label="Fixed costs per month" value={fixed} onChange={setFixed} />
      <Row id="demo-price" label="Price per shirt" value={price} onChange={setPrice} />
      <Row id="demo-var" label="Cost per shirt" value={variable} onChange={setVariable} />
      <div className="pt-6" aria-live="polite">
        {result.ok ? (
          <div className="flex items-end justify-between gap-4">
            <p className="text-[13px] leading-snug text-muted-foreground">
              Shirts per month
              <br />
              to break even
              <br />
              <span className="font-mono text-foreground">{formatMoney(result.value.breakEvenRevenue)}</span> in sales
            </p>
            <p className="display text-7xl leading-none">{Number(result.value.breakEvenUnits).toLocaleString("en-US")}</p>
          </div>
        ) : (
          <p className="text-sm text-destructive">{result.error.message}</p>
        )}
      </div>
    </div>
  );
}
