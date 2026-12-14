import { expect, test } from "vitest";
import { MODULES } from "@/lib/navigation";
import { areas, modules } from "@/lib/workspace/trackers";
import { schemas } from "@/lib/workspace/schemas";

test("every tracker has a dashboard slug, area and module-specific schema", () => {
  expect(modules).toHaveLength(10);
  for (const [slug] of modules) {
    expect(MODULES.some(item => item.slug === slug)).toBe(true);
    expect(areas[slug][1].length).toBeGreaterThan(0);
    const data = slug === "projects" ? { notes: {} } : { items: [], archive: [] };
    expect(schemas[slug].parse(data)).toEqual(data);
  }
  expect(schemas.projects.safeParse({ items: [] }).success).toBe(false);
  expect(schemas.goals.safeParse({ items: [{ title: "Incomplete" }] }).success).toBe(false);
});

test("plan and forecast drafts preserve input limits and reject unrelated fields", () => {
  const plan = schemas["business-plan"];
  expect(plan.safeParse({ plan: { summary: "a".repeat(10001) } }).success).toBe(false);
  expect(plan.safeParse({ plan: {}, courseNotes: { invalid: {} } }).success).toBe(false);
  expect(plan.safeParse({ plan: {}, profile: {} }).success).toBe(false);
  const draft = { finance: { actualRevenue: "0" }, forecast: { Expected: { growth: "5" } } };
  expect(schemas["financial-center"].parse(draft)).toEqual(draft);
});
