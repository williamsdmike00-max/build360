"use client";

import { useMemo, useState, useTransition } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { formatMoney, money, type Dec } from "@/lib/finance/decimal";
import { sensitivity } from "@/lib/workspace/forecast";
import {
  addScenario, deleteScenario, emptyActual, forecastMonth, forecastSchema, project, updateActual, variance,
  type ForecastData, type Scenario,
} from "@/lib/workspace/forecast-editor";
import { saveForecast } from "../workspace-actions";
import { CalculatorsPanel } from "./calculators-panel";

const amounts = [
  ["revenue", "Monthly revenue"], ["cost", "Cost of sales"], ["expenses", "Operating expenses"],
  ["opening", "Opening cash"], ["cashIn", "Monthly cash in"], ["cashOut", "Monthly cash out"],
  ["growth", "Monthly growth (%)"],
] as const;
const metrics = { revenue: "Revenue", cost: "Cost of sales", expenses: "Operating expenses", profit: "Operating profit" };
const table = "w-full whitespace-nowrap text-right text-sm tabular-nums [&_tr]:border-b [&_th]:font-medium [&_th]:py-3 [&_td]:py-2 [&_tr>*]:px-2 [&_tr>*:first-child]:text-left";
type Props = { businessId: string; currency: string; month: string; initial: ForecastData; revision: number };

export function FinancialPanels(props: Props) {
  const [show, setShow] = useState(false);
  return (
    <>
      <div className="flex border-b border-rule">
        {["Calculators", "Forecast"].map((title, index) => (
          <Button key={title} aria-pressed={show === !!index} variant={show === !!index ? "default" : "ghost"}
            onClick={() => setShow(!!index)}>{title}</Button>
        ))}
      </div>
      <div hidden={show}><CalculatorsPanel currency={props.currency} /></div>
      <div hidden={!show}><ForecastPanel {...props} visible={show} /></div>
    </>
  );
}

function ForecastPanel({ businessId, currency, month, initial, revision, visible }: Props & { visible: boolean }) {
  const [data, setData] = useState(initial);
  const [version, setVersion] = useState(revision);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  const [metric, setMetric] = useState<keyof typeof metrics>("revenue");
  const [selected, setSelected] = useState<string>();
  const { scenarios, active, actuals } = data;
  const input = scenarios[active];
  const projections = useMemo(() => scenarios.map(project), [scenarios]);
  const points = projections[active] ?? [];
  const last = points.at(-1);
  const actualMonth = selected ?? input?.startMonth ?? month;
  const validMonth = forecastMonth.safeParse(actualMonth).success;
  const actual = actuals[actualMonth] ?? emptyActual;
  const display = (value?: Dec | null) => value ? formatMoney(money(value), currency) : "—";
  const lower = last?.row && sensitivity(input, Number(input.months));

  function change(next: ForecastData) {
    setData(next);
    setMessage("Unsaved changes");
  }

  function edit(fields: Partial<Scenario>) {
    change({ ...data, scenarios: scenarios.map((s, i) => i === active ? { ...s, ...fields } : s) });
  }

  function save() {
    const parsed = forecastSchema.safeParse(data);
    if (!parsed.success) {
      const path = parsed.error.issues[0].path.map(String);
      const location = path[0] === "actuals" ? "Actuals for " + path[1] :
        path[0] === "scenarios" ? "Scenario " + (Number(path[1]) + 1) : "Scenarios";
      setMessage(location + " — check " + (path[2] ?? "that names are unique") + ". Use valid months and numbers.");
      return;
    }
    start(async () => {
      try {
        const result = await saveForecast(businessId, parsed.data, version);
        if (result.revision !== undefined) {
          setVersion(result.revision);
          setData(parsed.data);
        }
        setMessage(result.error ?? "Forecast saved");
      } catch {
        setMessage("Save failed. Check your connection and try again.");
      }
    });
  }

  return (
    <fieldset disabled={pending} className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="display text-3xl">Forecast</h2>
        <div className="flex flex-wrap items-center gap-3">
          <span role="status" className="text-sm">{message}</span>
          <Button onClick={save}>{pending ? "Saving…" : "Save forecast"}</Button>
        </div>
      </div>
      <Card className="border-rule">
        <CardHeader>
          <CardTitle>Scenario assumptions</CardTitle>
          <CardDescription>Growth compounds monthly on revenue. Costs and expenses stay fixed. Cash changes by cash in minus cash out each month. All amounts in {currency}.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-end gap-3">
            {input && <>
              <div className="min-w-0 flex-1 basis-48">
                <Label htmlFor="scenario">Active scenario</Label>
                <Select id="scenario" value={active} onChange={e => change({ ...data, active: Number(e.target.value) })}>
                  {scenarios.map((s, i) => <option key={i} value={i}>{s.name || "Untitled"}</option>)}
                </Select>
              </div>
              <div className="flex-1 basis-48">
                <Label htmlFor="scenario-name">Scenario name</Label>
                <Input id="scenario-name" maxLength={60} value={input.name} onChange={e => edit({ name: e.target.value })} />
              </div>
            </>}
            <Button variant="outline" disabled={scenarios.length >= 100} onClick={() => change(addScenario(data, month))}>New scenario</Button>
            {input && <>
              <Button variant="outline" disabled={scenarios.length >= 100} onClick={() => change(addScenario(data, month, input))}>Duplicate</Button>
              <Button variant="ghost" className="text-destructive" onClick={() => {
                if (window.confirm("Delete " + input.name + "? Monthly actuals will be kept.")) change(deleteScenario(data));
              }}>Delete</Button>
            </>}
          </div>
          {input ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <Label htmlFor="forecast-start">Start month</Label>
              <Input id="forecast-start" type="month" max="9997-01" value={input.startMonth} onChange={e => edit({ startMonth: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="forecast-months">Months</Label>
              <Select id="forecast-months" value={input.months} onChange={e => edit({ months: e.target.value as Scenario["months"] })}>
                {["12", "24", "36"].map(n => <option key={n}>{n}</option>)}
              </Select>
            </div>
            {amounts.map(([key, label]) => (
              <div key={key}>
                <Label htmlFor={"forecast-" + key}>{label}</Label>
                <Input id={"forecast-" + key} inputMode="decimal" maxLength={40} value={input[key]}
                  onChange={e => edit({ [key]: e.target.value })} />
              </div>
            ))}
          </div> : <p>Create a scenario to project revenue, profit and cash.</p>}
          {input && <div className="overflow-x-auto">
            <table className={table}>
              <caption className="kicker text-left">Final month by scenario</caption>
              <thead><tr><th>Scenario</th><th>Ending month</th><th>Operating profit</th><th>Cash</th></tr></thead>
              <tbody>{scenarios.map((s, i) => {
                const end = projections[i].at(-1);
                return <tr key={i} className={i === active ? "bg-muted" : ""}>
                  <th scope="row">{s.name || "Untitled"}</th><td>{end?.month ?? "—"}</td>
                  <td>{display(end?.row?.profit)}</td><td>{display(end?.row?.cash)}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>}
        </CardContent>
      </Card>
      {input && <Card>
        <CardHeader>
          <CardTitle>Monthly projection</CardTitle>
          <CardDescription>Operating profit equals revenue minus cost of sales and operating expenses.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!last?.row ? <p>Complete all assumptions to see projections. Growth must be above −100% and at most 100%. Only growth and opening cash can be negative.</p> : <>
            <p className="border-y border-rule py-3 text-sm">
              {lower ? <>With growth one percentage point lower, operating profit in {last.month} would be <strong>{display(lower)}</strong> instead of {display(last.row.profit)}.</>
                : "Sensitivity is unavailable because lowering growth by one point would reach or exceed a 100% decline."}
            </p>
            {visible && <div className="h-72">
              <ResponsiveContainer>
                <LineChart data={points.map(({ month, row }) => ({
                  month, revenue: row?.revenue.toNumber(), profit: row?.profit.toNumber(), cash: row?.cash.toNumber(),
                }))}>
                  <CartesianGrid strokeDasharray="2 4" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" fontSize={11} stroke="var(--muted-foreground)" minTickGap={25} />
                  <YAxis fontSize={11} stroke="var(--muted-foreground)" width={85} tickFormatter={v => formatMoney(v, currency).replace(/\.00$/, "")} />
                  <Tooltip formatter={v => formatMoney(String(v), currency)} contentStyle={{ background: "var(--card)", borderColor: "var(--border)" }} />
                  <Legend />
                  <Line dataKey="revenue" name="Revenue" stroke="var(--foreground)" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line dataKey="profit" name="Operating profit" stroke="var(--success)" strokeWidth={2} dot={false} isAnimationActive={false} />
                  <Line dataKey="cash" name="Cash" stroke="var(--gold)" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>}
            <div className="max-h-80 overflow-auto">
              <table className={table} aria-label="Monthly projection">
                <thead className="sticky top-0 bg-card"><tr><th>Month</th><th>Revenue</th><th>Operating profit</th><th>Cash</th></tr></thead>
                <tbody>{points.map(({ month, row }) => <tr key={month}>
                  <th scope="row">{month}</th><td>{display(row?.revenue)}</td><td>{display(row?.profit)}</td><td>{display(row?.cash)}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </>}
        </CardContent>
      </Card>}
      <Card>
        <CardHeader>
          <CardTitle>Monthly actuals</CardTitle>
          <CardDescription>Actuals are shared across scenarios. Difference equals actual minus forecast. A dash means a value is missing.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label htmlFor="actual-month">Actuals month</Label>
              <Input id="actual-month" type="month" max="9999-12" aria-invalid={!validMonth}
                value={actualMonth} onChange={e => setSelected(e.target.value)} />
            </div>
            {(["revenue", "cost", "expenses"] as const).map(key => <div key={key}>
              <Label htmlFor={"actual-" + key}>{metrics[key]}</Label>
              <Input id={"actual-" + key} inputMode="decimal" maxLength={40} value={actual[key]} disabled={!validMonth}
                onChange={e => change(updateActual(data, actualMonth, key, e.target.value))} />
            </div>)}
          </div>
          {!validMonth ? <p className="text-sm">Choose a valid month to enter actuals.</p> :
            input && !points.some(p => p.month === actualMonth) && <p className="text-sm">This month falls outside the active forecast.</p>}
          {points.length > 0 && <>
            <div className="max-w-xs">
              <Label htmlFor="compare-metric">Compare by month</Label>
              <Select id="compare-metric" value={metric} onChange={e => setMetric(e.target.value as keyof typeof metrics)}>
                {Object.entries(metrics).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </Select>
            </div>
            <div className="max-h-80 overflow-auto">
              <table className={table} aria-label={metrics[metric] + " variance"}>
                <thead className="sticky top-0 bg-card"><tr><th>Month</th><th>Forecast</th><th>Actual</th><th>Difference</th></tr></thead>
                <tbody>{points.map(point => {
                  const result = variance(input, point, actuals[point.month] ?? emptyActual, metric);
                  return <tr key={point.month} className={point.month === actualMonth ? "bg-muted" : ""}>
                    <th scope="row"><button className="underline underline-offset-4" onClick={() => setSelected(point.month)}>{point.month}</button></th>
                    <td>{display(result.baseline)}</td><td>{display(result.actual)}</td><td>{display(result.difference)}</td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
          </>}
          <Button onClick={save}>{pending ? "Saving…" : "Save forecast"}</Button>
          <span className="ml-3 text-sm">{message}</span>
        </CardContent>
      </Card>
    </fieldset>
  );
}
