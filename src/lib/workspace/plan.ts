export const sections = [
  "Executive summary",
  "Business description",
  "Mission and vision",
  "Products and services",
  "Industry analysis",
  "Target market",
  "Competitive analysis",
  "Marketing strategy",
  "Sales strategy",
  "Management structure",
  "Operational plan",
  "Technology requirements",
  "Legal considerations",
  "Startup costs",
  "Financial projections",
  "Funding requirements",
  "Risk assessment",
  "Growth strategy",
  "Implementation timeline",
  "Supporting references",
];
export const planPrompts = [
  "Summarize your offer, customer, current stage, and next milestone.",
  "Describe the problem you solve and the scope of your business.",
  "State your purpose and what you want the business to become.",
  "List each offer, how it is delivered, and what customers receive.",
  "Record market evidence and cite sources and publication dates.",
  "Describe your primary segment and its buying needs.",
  "Compare alternative products and prices using observed evidence.",
  "Choose acquisition channels, a budget, and measures of success.",
  "Outline the path from first inquiry to purchase and follow-up.",
  "Assign responsibilities and identify gaps.",
  "Document delivery, suppliers, capacity, and quality checks.",
  "List the systems you need and who will maintain them.",
  "Record applicable obligations and how you verified them.",
  "Itemize one-time investments and estimates.",
  "Document assumptions, profit, and cash under each scenario.",
  "Explain how much funding you need, when, and for what.",
  "List major risks, triggers, mitigations, and owners.",
  "Identify options for growth and the evidence needed to pursue them.",
  "Set milestones, dependencies, and target dates.",
  "List sources, dates, and links that support this plan.",
];

export type CourseNote = {
  project: string;
  source: string;
  section: string;
  kind: string;
  finding: string;
  decision: string;
};

export type CoursePlanInput = {
  plan: Record<string, string>;
  courseNotes?: Record<string, CourseNote>;
  profile?: Record<string, string>;
};

export function buildCoursePlan(workspace: CoursePlanInput) {
  const notes = Object.values(workspace.courseNotes ?? {});
  if (!notes.length) throw new Error("Save a project takeaway first.");
  const plan = { ...workspace.plan };
  // A later project can fill a gap left by an earlier merge.
  for (const [index, section] of sections.entries()) {
    if (plan[section] === "Evidence still needed. " + planPrompts[index] || !plan[section]?.trim())
      delete plan[section];
  }
  const append = (section: string, text: string) => {
    if (!sections.includes(section))
      throw new Error("Choose a supported business-plan section.");
    const present = section === "Supporting references"
      ? plan[section]?.split("\n\n").includes(text)
      : plan[section]?.includes(text);
    if (!present)
      plan[section] = [plan[section], text].filter(Boolean).join("\n\n");
    if (plan[section].length > 10000)
      throw new Error(
        "Shorten the material for " + section + " before adding this draft.",
      );
  };
  for (const note of notes) {
    const reference = [note.project, note.source].filter(Boolean).join(", ");
    append(
      note.section,
      note.decision +
        "\n" +
        note.kind +
        ": " +
        note.finding +
        " (" +
        reference +
        ")",
    );
    append("Supporting references", reference);
  }
  const profile = workspace.profile ?? {};
  if (profile.description) append("Business description", profile.description);
  if (profile.customers) append("Target market", profile.customers);
  if (profile.offer) append("Products and services", profile.offer);
  if (!plan["Executive summary"]) {
    const decisions = notes
      .filter((n) => n.section !== "Supporting references")
      .slice(0, 3);
    plan["Executive summary"] = [
      profile.description || profile.name,
      ...decisions.map((n) => n.decision + " (" + n.project + ")"),
    ]
      .filter(Boolean)
      .join("\n\n");
  }
  for (const [index, section] of sections.entries()) {
    if (!plan[section]?.trim())
      plan[section] = "Evidence still needed. " + planPrompts[index];
    if (plan[section].length > 10000)
      throw new Error(
        "Shorten the material for " + section + " before adding this draft.",
      );
  }
  return plan;
}


export function mergeEdits(
  base: unknown,
  draft: unknown,
  latest: unknown,
): unknown {
  const equal = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  if (equal(base, draft)) return latest;
  if (equal(base, latest) || equal(draft, latest)) return draft;
  const record = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === "object" && !Array.isArray(v);
  if (record(base) && record(draft) && record(latest)) {
    const keys = new Set([
      ...Object.keys(base),
      ...Object.keys(draft),
      ...Object.keys(latest),
    ]);
    return Object.fromEntries(
      Array.from(keys, (key) => [
        key,
        mergeEdits(base[key], draft[key], latest[key]),
      ]).filter(([, v]) => v !== undefined),
    );
  }
  throw new Error("Concurrent edits to the same field");
}
