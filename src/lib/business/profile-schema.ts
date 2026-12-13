import { z } from "zod";
import { BUSINESS_OBJECTIVES, BUSINESS_STAGES } from "./constants";

/** Empty form fields become null ("unknown"), never zero. */
const optionalText = (max = 2000) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable().optional());

const optionalMoney = z.preprocess(
  (v) => {
    if (v === null || v === undefined) return null;
    if (typeof v === "string") {
      const cleaned = v.replace(/[$,\s]/g, "");
      return cleaned === "" ? null : Number(cleaned);
    }
    return v;
  },
  z.number({ message: "Enter a number" }).nonnegative("Cannot be negative").max(1e12).nullable().optional(),
);

const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === null || v === undefined || (typeof v === "string" && v.trim() === "") ? null : Number(v)),
    z.number({ message: "Enter a whole number" }).int().min(min).max(max).nullable().optional(),
  );

const stageValues = BUSINESS_STAGES.map((s) => s.value) as [string, ...string[]];
const objectiveValues = BUSINESS_OBJECTIVES.map((o) => o.value) as [string, ...string[]];

export const businessProfileSchema = z.object({
  name: z.string().trim().min(1, "Give your business a name (a working name is fine)").max(200),
  industry: optionalText(200),
  description: optionalText(),
  country: optionalText(100),
  region: optionalText(100),
  city: optionalText(100),
  stage: z.enum(stageValues, { message: "Choose the stage that fits best" }),
  legal_structure: optionalText(100),
  employee_count: optionalInt(0, 1_000_000),
  products_services: optionalText(),
  target_customers: optionalText(),
  owner_experience: optionalText(),
  available_resources: optionalText(),
  currency: z.string().length(3).default("USD"),
  startup_budget: optionalMoney,
  monthly_revenue: optionalMoney,
  monthly_cogs: optionalMoney,
  monthly_operating_expenses: optionalMoney,
  objectives: z.array(z.enum(objectiveValues)).max(10).default([]),
  challenges: optionalText(),
  weekly_hours: optionalInt(0, 168),
  desired_involvement: optionalText(200),
  risk_tolerance: z.preprocess((v) => (v === "" ? null : v), z.enum(["low", "medium", "high"]).nullable().optional()),
});

export type BusinessProfileInput = z.input<typeof businessProfileSchema>;
export type BusinessProfile = z.output<typeof businessProfileSchema>;
