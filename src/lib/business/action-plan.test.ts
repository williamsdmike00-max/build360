import { describe, expect, it } from "vitest";
import { buildStarterActionPlan } from "./action-plan";
import { businessProfileSchema } from "./profile-schema";

const parse = (input: Record<string, unknown>) => businessProfileSchema.parse(input);

describe("businessProfileSchema", () => {
  it("treats blank fields as unknown (null), not zero", () => {
    const p = parse({ name: "Tire Pros", stage: "established", monthly_revenue: "", employee_count: "" });
    expect(p.monthly_revenue).toBeNull();
    expect(p.employee_count).toBeNull();
  });
  it("parses formatted money", () => {
    expect(parse({ name: "X", stage: "established", monthly_revenue: "$12,500.50" }).monthly_revenue).toBe(12500.5);
  });
  it("rejects negative money and missing names", () => {
    expect(businessProfileSchema.safeParse({ name: "X", stage: "established", monthly_revenue: "-5" }).success).toBe(false);
    expect(businessProfileSchema.safeParse({ name: "", stage: "established" }).success).toBe(false);
  });
});

describe("buildStarterActionPlan", () => {
  it("starts pre-revenue businesses with validation tasks", () => {
    const plan = buildStarterActionPlan(parse({ name: "Idea", stage: "exploring" }));
    expect(plan[0].framework_stage).toBe("B");
    expect(plan.some((t) => t.title.includes("startup budget"))).toBe(true);
  });
  it("asks established businesses for missing financials instead of guessing", () => {
    const plan = buildStarterActionPlan(parse({ name: "Shop", stage: "established", legal_structure: "LLC" }));
    expect(plan[0].title).toMatch(/revenue and expenses/);
  });
  it("does not ask for numbers that were provided", () => {
    const plan = buildStarterActionPlan(
      parse({ name: "Shop", stage: "established", legal_structure: "LLC", monthly_revenue: 10000, monthly_operating_expenses: 7000, monthly_cogs: 3000 }),
    );
    expect(plan.some((t) => t.title.includes("revenue and expenses"))).toBe(false);
    expect(plan.some((t) => t.title.includes("cost of goods"))).toBe(false);
  });
  it("adds objective-specific tasks and sorts by priority", () => {
    const plan = buildStarterActionPlan(parse({ name: "Shop", stage: "struggling", objectives: ["automate", "improve_profit"] }));
    expect(plan.some((t) => t.framework_stage === "D")).toBe(true);
    const ranks = plan.map((t) => ({ high: 0, medium: 1, low: 2 })[t.priority]);
    expect([...ranks].sort()).toEqual(ranks);
  });
});
