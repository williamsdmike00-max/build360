import { D, type Dec } from "@/lib/finance/decimal";

export function decimal(value: string | undefined) {
  const raw = value?.trim() ?? "";
  const grouped = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)
    ? raw.replaceAll(",", "")
    : raw;
  const input = grouped.replace(/^(-?)\./, (_, sign: string) => sign + "0.");
  return /^-?\d{1,15}(\.\d{1,8})?$/.test(input) ? new D(input) : null;
}

export function forecast(input: Record<string, string>, months: number) {
  const values = [
    "revenue",
    "cost",
    "expenses",
    "opening",
    "cashIn",
    "cashOut",
    "growth",
  ].map((key) => decimal(input[key]));
  if (values.some((value) => value === null)) return null;
  const [revenue, cost, expenses, opening, cashIn, cashOut, growth] =
    values as Dec[];
  if (
    [revenue, cost, expenses, cashIn, cashOut].some((value) =>
      value.isNegative(),
    ) ||
    growth.lte(-100) ||
    growth.gt(100)
  )
    return null;
  const factor = growth.div(100).plus(1);
  let cash = opening;
  return Array.from({ length: months }, (_, index) => {
    const projected = revenue.mul(factor.pow(index));
    cash = cash.plus(cashIn).minus(cashOut);
    return {
      month: index + 1,
      revenue: projected,
      gross: projected.minus(cost),
      profit: projected.minus(cost).minus(expenses),
      cash,
    };
  });
}

function monthIndex(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5));
}

/** Compare the selected month's net revenue with the same forecast month. */
export function compareActuals(
  rows: ReturnType<typeof forecast>,
  startMonth: string,
  month: string,
  actualRevenue: string,
) {
  const start = monthIndex(startMonth);
  const selected = monthIndex(month);
  if (start === null || selected === null) return null;
  const baseline = rows?.[selected - start]?.revenue;
  const actual = decimal(actualRevenue);
  if (!baseline || !actual) return null;
  return { actual, baseline, difference: actual.minus(baseline) };
}

/** Final-month operating profit if monthly growth falls by one percentage point. */
export function sensitivity(input: Record<string, string>, months: number) {
  const rate = decimal(input.growth);
  if (!rate || rate.gt(100)) return null;
  const growth = rate.minus(1).toFixed();
  return forecast({ ...input, growth }, months)?.at(-1)?.profit ?? null;
}
