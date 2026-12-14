export const rubric = [
  [
    "Verified customer demand",
    20,
    "Interview prospective customers and record evidence of willingness to pay.",
  ],
  [
    "Financial viability",
    20,
    "Estimate unit costs, fixed expenses, and the break-even sales volume.",
  ],
  [
    "Competitive positioning",
    15,
    "Compare three relevant alternatives and identify a specific reason to choose you.",
  ],
  [
    "Customer acquisition",
    10,
    "Run a small acquisition test and track inquiries and conversions.",
  ],
  [
    "Recurring revenue potential",
    10,
    "Test whether customers will purchase again or subscribe.",
  ],
  [
    "Operational feasibility",
    10,
    "Document how you will deliver and check realistic capacity.",
  ],
  [
    "Owner capabilities",
    5,
    "Identify skill or time gaps and decide how to fill them.",
  ],
  [
    "Legal readiness",
    5,
    "Confirm local licensing, insurance, and registration requirements.",
  ],
  ["Scalability", 5, "Identify the first constraint that would limit growth."],
] as const;
export const gates = [
  "Financial exposure",
  "Regulatory obligations",
  "Safety obligations",
  "Demand validation",
] as const;

export type Evidence = {
  points: string;
  evidence: string;
  missing: string;
  confidence: string;
  weakness: string;
};
export type Gate = "" | "clear" | "blocked";
export type Assessment = {
  date: string;
  evidence: Record<string, Evidence>;
  gates: Record<string, Gate>;
};

export const emptyEvidence: Evidence = {
  points: "",
  evidence: "",
  missing: "",
  confidence: "",
  weakness: "",
};

export function assess(
  evidence: Assessment["evidence"],
  decisions: Assessment["gates"],
) {
  let available = 0;
  let points = 0;
  for (const [name, maximum] of rubric) {
    const entry = evidence[name];
    const value = Number(entry?.points);
    if (
      !entry?.points.trim() ||
      !entry.evidence.trim() ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > maximum
    )
      continue;
    available += maximum;
    points += value;
  }
  const score = available ? Math.round((points / available) * 100) : null;
  const result =
    score === null
      ? "Awaiting evidence"
      : available < 100
        ? "Provisional assessment"
        : score >= 90
          ? "Strong readiness"
          : score >= 75
            ? "Promising with improvements required"
            : score >= 60
              ? "Additional validation required"
              : "Not ready for substantial investment";
  const recommendation = gates.some((gate) => decisions[gate] === "blocked")
    ? "Stop — resolve the critical concern"
    : available < 100 || gates.some((gate) => decisions[gate] !== "clear")
      ? "Validate further before committing funds"
      : score! >= 90
        ? "Proceed"
        : score! >= 75
          ? "Revise"
          : score! >= 60
            ? "Validate further"
            : "Stop";
  return { score, available, result, recommendation };
}
