import { z } from "zod";
import { compareActuals, decimal, forecast } from "./forecast";

export const forecastMonth = z.string().regex(/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/);
const amount = z.string().trim().max(40).refine(value => !value || decimal(value) !== null);
const positiveOrZero = amount.refine(value => !decimal(value)?.isNegative());
const growth = amount.refine(value => {
  const rate = decimal(value);
  return !rate || (rate.gt(-100) && rate.lte(100));
});
const actual = z.strictObject({ revenue: amount, cost: positiveOrZero, expenses: positiveOrZero });
const scenario = actual.extend({
  name: z.string().trim().min(1).max(60),
  startMonth: forecastMonth.refine(value => value <= "9997-01"),
  months: z.enum(["12", "24", "36"]),
  revenue: positiveOrZero,
  opening: amount,
  cashIn: positiveOrZero,
  cashOut: positiveOrZero,
  growth,
});

export const forecastSchema = z.strictObject({
  scenarios: z.array(scenario).max(100),
  active: z.int().nonnegative(),
  actuals: z.record(forecastMonth, actual),
}).refine(({ scenarios, active }) => active < Math.max(1, scenarios.length))
  .refine(({ scenarios }) => new Set(scenarios.map(s => s.name.toLowerCase())).size === scenarios.length);

export type ForecastData = z.infer<typeof forecastSchema>;
export type Scenario = z.infer<typeof scenario>;
export const emptyActual = { revenue: "", cost: "", expenses: "" };

export function updateActual(data: ForecastData, month: string, key: keyof typeof emptyActual, value: string) {
  if (!forecastMonth.safeParse(month).success) return data;
  const next = { ...(data.actuals[month] ?? emptyActual), [key]: value };
  const actuals = { ...data.actuals, [month]: next };
  if (Object.values(next).every(v => !v.trim())) delete actuals[month];
  return { ...data, actuals };
}

export function addScenario(data: ForecastData, startMonth: string, source?: Scenario): ForecastData {
  const { scenarios } = data;
  const base = source ? source.name.trim().slice(0, 50) + " copy" : scenarios.length ? "Scenario" : "Base";
  const names = new Set(scenarios.map(s => s.name.trim().toLowerCase()));
  let name = base;
  for (let i = 2; names.has(name.toLowerCase()); i++) name = base + " " + i;
  const next: Scenario = source ? { ...source, name } : {
    ...emptyActual, name, startMonth, months: "12", opening: "", cashIn: "", cashOut: "", growth: "0",
  };
  return { ...data, active: scenarios.length, scenarios: [...scenarios, next] };
}

export function deleteScenario(data: ForecastData): ForecastData {
  const scenarios = data.scenarios.filter((_, index) => index !== data.active);
  return { ...data, scenarios, active: Math.max(0, Math.min(data.active, scenarios.length - 1)) };
}

export function project(input: Scenario) {
  if (!scenario.shape.startMonth.safeParse(input.startMonth).success) return [];
  const count = Number(input.months);
  const rows = forecast(input, count);
  const date = new Date(input.startMonth + "-01T00:00:00Z");
  return Array.from({ length: count }, (_, index) => {
    const month = date.toISOString().slice(0, 7);
    date.setUTCMonth(date.getUTCMonth() + 1);
    return { month, row: rows?.[index], rows };
  });
}

export function variance(input: Scenario, point: ReturnType<typeof project>[number],
  values: typeof emptyActual, metric: keyof typeof emptyActual | "profit") {
  if (metric === "revenue") {
    const revenue = compareActuals(point.rows, input.startMonth, point.month, values.revenue);
    return revenue ?? { baseline: point.row?.revenue, actual: decimal(values.revenue), difference: undefined };
  }
  const cost = positiveOrZero.safeParse(values.cost).success ? decimal(values.cost) : null;
  const expenses = positiveOrZero.safeParse(values.expenses).success ? decimal(values.expenses) : null;
  const sales = decimal(values.revenue);
  const profit = sales && cost && expenses ? sales.minus(cost).minus(expenses) : null;
  const actual = { profit, cost, expenses }[metric];
  const baseline = metric === "profit" ? point.row?.profit : decimal(input[metric]);
  return { baseline, actual, difference: actual && baseline ? actual.minus(baseline) : null };
}
