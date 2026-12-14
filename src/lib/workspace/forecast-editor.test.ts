import { expect, test } from "vitest";
import { schemas } from "./schemas";
import { addScenario, deleteScenario, emptyActual, project, updateActual, variance, type Scenario } from "./forecast-editor";

const base: Scenario = {
  name: "Base", months: "12", startMonth: "2026-12", revenue: "100.10", cost: "15.10", expenses: "20",
  opening: "-1", cashIn: ".30", cashOut: ".10", growth: "10",
};
const actual = { revenue: "110.12", cost: "16.11", expenses: "0" };
const data = { scenarios: [base], active: 0, actuals: { "2027-01": actual } };

test("actuals are edited independently by valid month and cleared without losing zeroes", () => {
  expect(updateActual(data, "10000-01", "cost", "1")).toBe(data);
  const next = updateActual(data, "2027-02", "cost", "0");
  expect(next.actuals["2027-02"].cost).toBe("0");
  expect(updateActual(next, "2027-02", "cost", "")).toEqual(data);
});

test("copies have unique names and deleting even the last scenario keeps business actuals", () => {
  const copy = addScenario(data, "2027-01", base);
  expect(copy.active).toBe(1);
  expect(copy.scenarios[1]).toEqual({ ...base, name: "Base copy" });
  expect(addScenario(copy, "2027-01", base).scenarios[2].name).toBe("Base copy 2");
  expect(deleteScenario(copy)).toEqual(data);
  const empty = schemas.forecast.parse(deleteScenario(data));
  expect(empty.actuals).toEqual(data.actuals);
  expect(empty.scenarios).toEqual([]);
  expect(schemas.forecast.parse(addScenario(empty, "2027-01")).scenarios[0].revenue).toBe("");
});

test("calendar projections span all supported horizons and keep cash separate", () => {
  for (const months of ["12", "24", "36"] as const) {
    const points = project({ ...base, months });
    expect(points).toHaveLength(Number(months));
    expect(points.at(-1)?.month).toBe((2026 + Number(months) / 12) + "-11");
    expect(points[1].row?.cash.toString()).toBe("-0.6");
  }
  expect(project({ ...base, startMonth: "" })).toEqual([]);
});

test("variance uses actual minus forecast, including zero, cents and missing inputs", () => {
  const point = project(base)[1];
  expect(point.month).toBe("2027-01");
  expect(variance(base, point, actual, "revenue").difference?.toString()).toBe("0.01");
  expect(variance(base, point, actual, "cost").difference?.toString()).toBe("1.01");
  expect(variance(base, point, actual, "expenses").difference?.toString()).toBe("-20");
  expect(variance(base, point, actual, "profit").difference?.toString()).toBe("19");
  expect(variance(base, point, { ...actual, cost: "" }, "profit").actual).toBeNull();
  expect(variance(base, point, emptyActual, "revenue").difference).toBeUndefined();
  const draft = { ...base, cashIn: "" };
  expect(variance(draft, project(draft)[1], actual, "revenue").actual?.toString()).toBe("110.12");
});

test("forecast records reject invalid dates, amounts, horizons, selections and ambiguous names", () => {
  const valid = (input: unknown) => schemas.forecast.safeParse(input).success;
  expect(valid(data)).toBe(true);
  for (const fields of [{ months: "6" }, { growth: "-100" }, { startMonth: "2026-13" }, { name: " " },
    { cost: "-1" }, { revenue: "1,2" }, { cashOut: "bad" }, { extra: 1 }]) {
    expect(valid({ ...data, scenarios: [{ ...base, ...fields }] })).toBe(false);
  }
  expect(valid({ ...data, active: 1 })).toBe(false);
  expect(valid({ ...data, scenarios: [base, { ...base, name: " base " }] })).toBe(false);
  expect(valid({ ...data, actuals: { "2027-13": actual } })).toBe(false);
  expect(valid({ ...data, actuals: { "2027-01": { ...actual, revenue: "-1" } } })).toBe(true);
});
