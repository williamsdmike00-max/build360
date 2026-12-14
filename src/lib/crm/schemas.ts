import { z } from "zod";

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const optText = (max: number) => z.preprocess(blankToNull, z.string().trim().max(max).nullable().optional());

export const CONTACT_STATUSES = [
  { value: "lead", label: "Lead" },
  { value: "customer", label: "Customer" },
  { value: "inactive", label: "Inactive" },
] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number]["value"];

export const ACTIVITY_TYPES = [
  { value: "note", label: "Note" },
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
  { value: "meeting", label: "Meeting" },
] as const;

/** "vip, Wholesale ,vip" -> ["vip", "wholesale"] */
export function parseTags(input: unknown): string[] {
  const raw = Array.isArray(input) ? input.join(",") : typeof input === "string" ? input : "";
  const seen = new Set<string>();
  for (const part of raw.split(/[,;|]/)) {
    const tag = part.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 40);
    if (tag) seen.add(tag);
  }
  return [...seen].slice(0, 30);
}

export const contactSchema = z
  .object({
    first_name: optText(100),
    last_name: optText(100),
    email: z.preprocess(
      (v) => (typeof v === "string" ? (v.trim() === "" ? null : v.trim().toLowerCase()) : v),
      z.string().email("Enter a valid email").max(254).nullable().optional(),
    ),
    phone: optText(40),
    company: optText(200),
    source: optText(100),
    status: z.enum(["lead", "customer", "inactive"]).default("lead"),
    tags: z.preprocess(parseTags, z.array(z.string())),
  })
  .refine((c) => c.first_name || c.last_name || c.email || c.phone || c.company, {
    message: "Add at least a name, email, phone or company",
    path: ["first_name"],
  });
export type ContactInput = z.infer<typeof contactSchema>;

export const moneyInput = z.preprocess((v) => {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") {
    const cleaned = v.replace(/[$,\s]/g, "");
    return cleaned === "" ? null : Number(cleaned);
  }
  return v;
}, z.number({ message: "Enter a number" }).nonnegative("Cannot be negative").max(1e11).nullable().optional());

export const dealSchema = z.object({
  title: z.string().trim().min(1, "Give the deal a name").max(200),
  value: moneyInput,
  stage_id: z.string().uuid(),
  contact_id: z.preprocess(blankToNull, z.string().uuid().nullable().optional()),
  expected_close: z.preprocess(blankToNull, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()),
});

export const noteSchema = z.object({
  contact_id: z.string().uuid(),
  type: z.enum(["note", "call", "email", "meeting"]).default("note"),
  body: z.string().trim().min(1, "Write something first").max(5000),
});

export const followUpSchema = z.object({
  contact_id: z.string().uuid(),
  title: z.string().trim().min(1, "Describe the follow-up").max(200),
  due_date: z.preprocess(blankToNull, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()),
});

export function contactName(c: { first_name?: string | null; last_name?: string | null; email?: string | null; phone?: string | null; company?: string | null }) {
  const name = [c.first_name, c.last_name].filter(Boolean).join(" ").trim();
  return name || c.company || c.email || c.phone || "Unnamed contact";
}
