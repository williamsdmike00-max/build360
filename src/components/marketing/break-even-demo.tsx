"use client";

import { useState } from "react";
import { breakEven } from "@/lib/finance/calculators";
import { formatMoney } from "@/lib/finance/decimal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";

/** Live homepage demo powered by the same calculator the app uses. */
export function BreakEvenDemo() {
  const [fixed, setFixed] = useState("4000");
  const [price, setPrice] = useState("85");
  const [variable, setVariable] = useState("35");
  const result = breakEven({ fixedExpenses: fixed, sellingPrice: price, variableCostPerUnit: variable });

  return (
    <div className="rounded-2xl border bg-card p-6 shadow-lg">
      <p className="text-sm font-semibold uppercase tracking-wide text-gold">Try it: break-even calculator</p>
      <p className="mt-1 text-sm text-muted-foreground">Example: a mobile detailing service. Change the numbers.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="demo-fixed">Monthly fixed costs</Label>
          <Input id="demo-fixed" inputMode="decimal" value={fixed} onChange={(e) => setFixed(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="demo-price">Price per job</Label>
          <Input id="demo-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="demo-var">Supplies per job</Label>
          <Input id="demo-var" inputMode="decimal" value={variable} onChange={(e) => setVariable(e.target.value)} />
        </div>
      </div>
      <div className="mt-5" aria-live="polite">
        {result.ok ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-muted p-4">
              <p className="text-xs text-muted-foreground">Jobs needed per month</p>
              <p className="text-3xl font-bold">{result.value.breakEvenUnits}</p>
            </div>
            <div className="rounded-lg bg-muted p-4">
              <p className="text-xs text-muted-foreground">Revenue to break even</p>
              <p className="text-3xl font-bold">{formatMoney(result.value.breakEvenRevenue)}</p>
            </div>
          </div>
        ) : (
          <Alert tone="warning">{result.error.message}</Alert>
        )}
      </div>
    </div>
  );
}
