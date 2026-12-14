import { assert, test } from "vitest";
import { compareActuals, forecast, sensitivity } from "@/lib/workspace/forecast";

const input = {
  revenue: "1,000.10", cost: ".10", expenses: "300", opening: "-10",
  cashIn: "0.30", cashOut: ".10", growth: "10",
};

test("actual revenue is matched across calendar years, including zero and refunds", () => {
  const rows = forecast(input, 2);
  assert.equal(rows?.[1].cash.toString(), "-9.6");
  const compare = (month: string, value: string) =>
    compareActuals(rows, "2026-12", month, value)?.difference.toString();
  assert.equal(compare("2027-01", "1100.12"), "0.01");
  assert.equal(compare("2026-12", "-40"), "-1040.1");
  assert.equal(compare("2026-12", "0"), "-1000.1");
  assert.isUndefined(compare("2027-02", "1"));
  assert.isUndefined(compare("2026-12", ""));
});

test("sensitivity lowers growth by one point and respects forecast bounds", () => {
  assert.equal(sensitivity(input, 2)?.toString(), "790.009");
  assert.isNull(sensitivity({ ...input, growth: "-99" }, 2));
  for (const invalid of [{ growth: "101" }, { growth: "-100" }, { cost: "-1" }, { cashIn: "1,2" }])
    assert.isNull(forecast({ ...input, ...invalid }, 2));
});

test("forecast keeps cash and operating profit distinct across periods", () => {
  const rows = forecast(
    {
      revenue: "1000",
      cost: "100",
      expenses: "300",
      opening: "200",
      cashIn: "400",
      cashOut: "500",
      growth: "10",
    },
    2,
  )!;
  assert.equal(rows[0].profit.toString(), "600");
  assert.equal(rows[1].profit.toString(), "700");
  assert.equal(rows[1].cash.toString(), "0");
});
