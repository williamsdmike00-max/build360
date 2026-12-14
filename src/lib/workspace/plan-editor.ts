import { z } from "zod";
import { BUSINESS_OBJECTIVES, stageLabel } from "@/lib/business/constants";
import type { BusinessProfile } from "@/lib/business/profile-schema";
import { planPrompts, sections } from "@/lib/workspace/plan";
import { schemas, type ModuleData } from "@/lib/workspace/schemas";

export type PlanData = ModuleData<"business-plan">;
export type PlanText = PlanData["plan"];
export type Takeaway = NonNullable<PlanData["courseNotes"]>[string];

export function planProfile(b: Partial<BusinessProfile>) {
  const money = (value?: number | null) => value == null ? "" : [String(value), b.currency].filter(Boolean).join(" ");
  return {
    name: b.name ?? "",
    description: b.description ?? "",
    offer: b.products_services ?? "",
    customers: b.target_customers ?? "",
    stage: b.stage ? stageLabel(b.stage) : "",
    industry: b.industry,
    location: [b.city, b.region, b.country].filter(Boolean).join(", "),
    structure: b.legal_structure,
    objectives: b.objectives?.map((id) => BUSINESS_OBJECTIVES.find((o) => o.value === id)?.label).join(", "),
    employees: b.employee_count,
    experience: b.owner_experience,
    resources: b.available_resources,
    hours: b.weekly_hours,
    involvement: b.desired_involvement,
    budget: money(b.startup_budget),
    revenue: money(b.monthly_revenue),
    costs: money(b.monthly_cogs),
    expenses: money(b.monthly_operating_expenses),
    challenges: b.challenges,
    risk: b.risk_tolerance,
  };
}

export type PlanProfile = ReturnType<typeof planProfile>;

export function courseProfile({ name, description, customers, offer }: PlanProfile) {
  return { name, description, customers, offer };
}

const context: [keyof PlanProfile, string, number[]][] = [
  ["name", "Business", [0, 1, 2, 19]],
  ["description", "Description", [0, 1, 3]],
  ["stage", "Stage", [0, 18]],
  ["objectives", "Objectives", [0, 2, 7, 17, 18]],
  ["industry", "Industry", [1, 4, 6, 19]],
  ["location", "Location", [1, 4, 5, 12]],
  ["structure", "Legal structure", [1, 12]],
  ["offer", "Offer", [3, 6, 8, 11]],
  ["customers", "Target customers", [5, 6, 7, 8, 17]],
  ["employees", "Employees", [9, 10]],
  ["experience", "Owner experience", [9]],
  ["involvement", "Owner involvement", [2, 9]],
  ["resources", "Resources", [10, 11, 13, 15]],
  ["hours", "Hours per week", [10, 18]],
  ["budget", "Startup budget", [13, 15]],
  ["revenue", "Monthly revenue", [14]],
  ["costs", "Monthly cost of goods sold", [14]],
  ["expenses", "Monthly operating expenses", [14]],
  ["challenges", "Challenges", [10, 16]],
  ["risk", "Risk tolerance", [16]],
];

export function sectionOutline(profile: PlanProfile, index: number) {
  const details = context.flatMap(([key, label, indexes]) => {
    const value = String(profile[key] ?? "").trim();
    return indexes.includes(index) && value ? [label + ": " + value] : [];
  });
  return [details.join("\n"), planPrompts[index], "Evidence to collect:\nNext action:"].filter(Boolean).join("\n\n");
}

const schema = schemas["business-plan"].shape;
const note = schema.courseNotes.unwrap().valueType.extend({
  project: z.string().trim().min(1).max(180),
  finding: z.string().trim().min(1).max(2000),
  decision: z.string().trim().min(1).max(2000),
  source: z.string().trim().max(300),
  section: z.enum(sections.slice(0, -1)),
});

const text = schema.plan.refine((plan) => Object.keys(plan).every((key) => sections.includes(key)));
export const planChange = z.object({
  plan: text,
  change: z.discriminatedUnion("action", [
    z.object({ action: z.literal("save") }),
    z.object({ action: z.literal("snapshot") }),
    z.object({ action: z.literal("restore"), index: z.int().min(0).max(99) }),
    z.object({ action: z.literal("apply"), reviewed: text }),
    z.object({ action: z.literal("note"), id: z.uuid(), note }),
    z.object({ action: z.literal("remove"), id: z.uuid() }),
  ]),
});

export type PlanChange = z.infer<typeof planChange>["change"];

// PostgreSQL jsonb::text adds one space after each structural comma and colon.
function storageBytes(value: unknown): number {
  if (!value || typeof value !== "object") return new TextEncoder().encode(JSON.stringify(value)).length;
  const entries = Object.entries(value);
  return 2 + Math.max(0, entries.length - 1) * 2 + entries.reduce((sum, [key, item]) =>
    sum + (Array.isArray(value) ? 0 : storageBytes(key) + 2) + storageBytes(item), 0);
}

export function updatePlan(current: PlanData, { plan, change }: z.infer<typeof planChange>, date: string) {
  const versions = [...(current.versions ?? [])];
  const courseNotes = { ...current.courseNotes };
  let protectedVersions = 1;
  const next = { plan, versions, courseNotes };
  if (change.action === "note") courseNotes[change.id] = change.note;
  if (change.action === "remove") delete courseNotes[change.id];
  if (change.action === "restore" || change.action === "apply" || change.action === "snapshot") {
    const replacement = change.action === "restore" ? versions[change.index]?.plan :
      change.action === "apply" ? change.reviewed : plan;
    if (!replacement) throw new Error("Version unavailable.");
    if (change.action === "snapshot") {
      versions.unshift({ date, plan });
    } else {
      const stored = current.plan;
      const differs = Object.keys(stored).length !== Object.keys(plan).length ||
        Object.keys(stored).some((key) => stored[key] !== plan[key]);
      versions.unshift({ date, plan: stored });
      if (differs) {
        versions.splice(1, 0, { date, plan });
        protectedVersions = 2;
      }
    }
    next.plan = replacement;
  }

  let bytes = storageBytes(next);
  while (versions.length > 100 || bytes > 1_000_000) {
    if (versions.length <= protectedVersions) throw new RangeError("Plan exceeds workspace storage.");
    bytes -= storageBytes(versions.pop()) + 2;
  }
  return next;
}
