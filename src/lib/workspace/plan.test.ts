import { assert, test } from "vitest";
import { buildCoursePlan, mergeEdits } from "@/lib/workspace/plan";

test("course plan preserves edits, cites findings, and identifies evidence gaps", () => {
  const business = {
    plan: { "Target market": "Existing analysis." },
    courseNotes: {
      test: {
        project: "Market study",
        source: "p. 2",
        kind: "Planning assumption",
        finding: "Referral customers may purchase again.",
        decision: "Test referral retention.",
        section: "Target market",
      },
    },
  };
  const plan = buildCoursePlan(business);
  assert.match(plan["Target market"], /Existing analysis/);
  assert.match(plan["Supporting references"], /Market study, p. 2/);
  assert.match(plan["Target market"], /Planning assumption/);
  assert.match(plan["Startup costs"], /Evidence still needed/);
  assert.deepEqual(buildCoursePlan({ ...business, plan }), plan);
});

test("independent edits survive while same-field conflicts pause", () => {
  const base = { gate: "unknown", finance: {} };
  assert.deepEqual(
    mergeEdits(
      base,
      { ...base, finance: { cost: "100" } },
      { ...base, gate: "blocked" },
    ),
    { gate: "blocked", finance: { cost: "100" } },
  );
  assert.throws(() =>
    mergeEdits(base, { ...base, gate: "clear" }, { ...base, gate: "blocked" }),
  );
});
