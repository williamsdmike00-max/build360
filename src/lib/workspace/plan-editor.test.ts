import { crc32 } from "node:zlib";
import { expect, test } from "vitest";
import { buildCoursePlan, planPrompts, sections } from "@/lib/workspace/plan";
import { courseProfile, planChange, planProfile, sectionOutline, updatePlan } from "@/lib/workspace/plan-editor";
import { wordDocument } from "@/lib/workspace/plan-word";

const date = "2026-12-14T01:00:00.000Z";
const plan = { "Target market": "Current edits" };
const note = {
  project: "Customer interviews", source: "p. 7", kind: "Project finding" as const,
  section: "Target market", finding: "Buyers prefer demos", decision: "Offer demos",
};

test("outlines use relevant onboarding details, preserve zero and omit unknowns", () => {
  const profile = planProfile({
    name: "Studio", target_customers: "Artists", monthly_revenue: 0, currency: "USD",
    stage: "preparing_launch", objectives: ["more_customers"], products_services: "Lessons",
  });
  sections.forEach((_, index) => expect(sectionOutline(profile, index)).toContain(planPrompts[index]));
  expect(sectionOutline(profile, 0)).toContain("Preparing to launch");
  expect(sectionOutline(profile, 0)).toContain("Acquire more customers");
  expect(sectionOutline(profile, 5)).toContain("Artists");
  expect(sectionOutline(profile, 14)).toContain("0 USD");
  expect(sectionOutline(profile, 14)).not.toContain("expenses");
  expect(courseProfile(profile)).toMatchObject({ offer: "Lessons", customers: "Artists" });
});

test("only accepts known sections and substantive takeaways", () => {
  const valid = { action: "note", id: crypto.randomUUID(), note };
  expect(planChange.safeParse({ plan, change: valid }).success).toBe(true);
  for (const change of [{ decision: " " }, { finding: " " }, { section: "Unknown" }, { section: "Supporting references" }]) {
    expect(planChange.safeParse({ plan, change: { ...valid, note: { ...note, ...change } } }).success).toBe(false);
  }
});

test("later takeaways replace evidence gaps without losing earlier references", () => {
  const first = buildCoursePlan({ plan: {}, courseNotes: { a: { ...note, section: "Sales strategy", source: "p. 71" } } });
  const merged = buildCoursePlan({ plan: first, courseNotes: { b: note } });
  expect(merged["Target market"]).not.toContain("Evidence still needed");
  expect(merged["Supporting references"].split("\n\n")).toHaveLength(2);
});

test("apply and restore snapshot current edits, leaving project notes intact", () => {
  const reviewed = { "Target market": "Reviewed" };
  const current = { plan, courseNotes: { a: note } };
  const applied = updatePlan(current, { plan, change: { action: "apply", reviewed } }, date);
  expect(applied.versions).toEqual([{ date, plan }]);
  const restored = updatePlan(applied, { plan: reviewed, change: { action: "restore", index: 0 } }, date);
  expect(restored.plan).toEqual(plan);
  expect(restored.versions[0].plan).toEqual(reviewed);
  expect(restored.courseNotes).toEqual(current.courseNotes);
  expect(applied.versions).toHaveLength(1);
  expect(() => updatePlan(current, { plan, change: { action: "restore", index: 0 } }, date)).toThrow();
});

test("retains newest 100 or fewer under the JSONB byte limit", () => {
  const versions = Array.from({ length: 100 }, (_, index) => ({ date, plan: { "Target market": String(index) } }));
  const saved = updatePlan({ plan, versions }, { plan, change: { action: "snapshot" } }, date);
  expect(saved.versions).toHaveLength(100);
  expect(saved.versions.at(-1)?.plan["Target market"]).toBe("98");
  const large = Object.fromEntries(sections.map((name) => [name, "é".repeat(10000)]));
  const recent = { date, plan: large };
  const trimmed = updatePlan({ plan, versions: [recent, recent] }, { plan: large, change: { action: "snapshot" } }, date);
  expect(() => updatePlan({ plan: large }, {
    plan: { ...large, "Target market": "Unsaved" }, change: { action: "apply", reviewed: large },
  }, date)).toThrow(RangeError);
  expect(trimmed.versions).toEqual([recent]);
  const huge = Object.fromEntries(sections.map((name) => [name, "界".repeat(10000)]));
  expect(() => updatePlan({ plan }, { plan: huge, change: { action: "snapshot" } }, date)).toThrow(RangeError);
});

test("Word export contains readable ZIP entries with valid CRCs and escaped XML", async () => {
  const bytes = Buffer.from(await wordDocument("A & B", { "Target market": "Café <one>\nTwo\u0001" }).arrayBuffer());
  const end = bytes.length - 22;
  expect(bytes.readUInt32LE(end)).toBe(0x06054b50);
  let offset = bytes.readUInt32LE(end + 16);
  const parts: Record<string, string> = {};
  for (let i = 0; i < bytes.readUInt16LE(end + 10); i++) {
    expect(bytes.readUInt32LE(offset)).toBe(0x02014b50);
    const local = bytes.readUInt32LE(offset + 42);
    expect(bytes.readUInt32LE(local)).toBe(0x04034b50);
    const length = bytes.readUInt16LE(offset + 28);
    const path = bytes.toString("utf8", offset + 46, offset + 46 + length);
    const start = local + 30 + length;
    const data = bytes.subarray(start, start + bytes.readUInt32LE(local + 18));
    expect(crc32(data)).toBe(bytes.readUInt32LE(offset + 16));
    parts[path] = data.toString();
    offset += 46 + length;
  }
  expect(offset).toBe(end);
  expect(parts["[Content_Types].xml"]).toContain("/word/document.xml");
  expect(parts["_rels/.rels"]).toContain("word/document.xml");
  const document = parts["word/document.xml"];
  expect(document).toContain("A &amp; B");
  expect(document).toContain("Café &lt;one&gt;");
  expect(document).toContain(">Two</w:t>");
  sections.forEach((name) => expect(document).toContain(name));
});
