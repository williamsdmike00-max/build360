import { assert, test } from "vitest";
import { assess, emptyEvidence, gates, rubric } from "@/lib/workspace/assessment";

test("partial readiness keeps unknown evidence visible and leaves gates unresolved", () => {
  const result = assess(
    {
      "Verified customer demand": {
        ...emptyEvidence,
        points: "20",
        evidence: "Five customers prepaid.",
      },
    },
    {},
  );
  assert.equal(result.result, "Provisional assessment");
  assert.equal(result.score, 100);
  assert.equal(result.available, 20);
  assert.match(result.recommendation, /Validate further/);
  assert.equal(
    assess(
      { "Verified customer demand": { ...emptyEvidence, points: "20" } },
      {},
    ).score,
    null,
  );
});

test("a critical concern blocks a fully evidenced high score", () => {
  const evidence = Object.fromEntries(
    rubric.map(([name, max]) => [
      name,
      { ...emptyEvidence, points: String(max), evidence: "Recorded evidence" },
    ]),
  );
  const decisions = Object.fromEntries(
    gates.map((gate) => [gate, "clear" as const]),
  );
  assert.equal(assess(evidence, decisions).recommendation, "Proceed");
  assert.match(
    assess(evidence, { ...decisions, "Safety obligations": "blocked" })
      .recommendation,
    /Stop/,
  );
});
