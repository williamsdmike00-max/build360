"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { contactName, contactSchema, dealSchema, followUpSchema, noteSchema } from "@/lib/crm/schemas";

export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  ok?: boolean;
  message?: string;
}

const uuid = z.string().uuid();

/** The signed-in user's business. RLS enforces access again on every query. */
async function context() {
  const user = await requireUser();
  const business = await getPrimaryBusiness(user.id);
  if (!business) redirect("/onboarding");
  return { user, business, supabase: await createClient() };
}

function fieldErrors(error: z.ZodError): FormState {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return { error: "Please fix the highlighted fields.", fieldErrors: out };
}

const formObject = (fd: FormData) => Object.fromEntries(fd.entries());
const refresh = () => revalidatePath("/dashboard", "layout");

// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------
export async function createContact(_: FormState, fd: FormData): Promise<FormState> {
  const { user, business, supabase } = await context();
  const parsed = contactSchema.safeParse(formObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { data, error } = await supabase
    .from("crm_contacts")
    .insert({ ...parsed.data, business_id: business.id, created_by: user.id })
    .select("id")
    .single();
  if (error?.code === "23505") return { error: "A contact with that email already exists.", fieldErrors: { email: "Already in your contacts" } };
  if (error || !data) return { error: "We couldn't save the contact. Please try again." };
  await supabase.from("crm_activities").insert({
    business_id: business.id,
    contact_id: data.id,
    type: "system",
    body: "Contact created",
    actor_id: user.id,
  });
  refresh();
  redirect(`/dashboard/contacts/${data.id}`);
}

export async function updateContact(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const { business, supabase } = await context();
  if (!uuid.safeParse(id).success) return { error: "Invalid contact." };
  const parsed = contactSchema.safeParse(formObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { error } = await supabase.from("crm_contacts").update(parsed.data).eq("id", id).eq("business_id", business.id);
  if (error?.code === "23505") return { error: "Another contact already uses that email.", fieldErrors: { email: "Already in your contacts" } };
  if (error) return { error: "We couldn't save your changes. Please try again." };
  refresh();
  return { ok: true, message: "Saved." };
}

export async function deleteContact(id: string) {
  const { business, supabase } = await context();
  if (!uuid.safeParse(id).success) return;
  await supabase.from("crm_contacts").delete().eq("id", id).eq("business_id", business.id);
  refresh();
  redirect("/dashboard/contacts");
}

// ---------------------------------------------------------------------------
// Timeline and follow-ups
// ---------------------------------------------------------------------------
export async function addActivity(_: FormState, fd: FormData): Promise<FormState> {
  const { user, business, supabase } = await context();
  const parsed = noteSchema.safeParse(formObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { error } = await supabase.from("crm_activities").insert({ ...parsed.data, business_id: business.id, actor_id: user.id });
  if (error) return { error: "We couldn't save that. Please try again." };
  refresh();
  return { ok: true };
}

export async function addFollowUp(_: FormState, fd: FormData): Promise<FormState> {
  const { business, supabase } = await context();
  const parsed = followUpSchema.safeParse(formObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { error } = await supabase.from("tasks").insert({
    business_id: business.id,
    contact_id: parsed.data.contact_id,
    title: parsed.data.title,
    due_date: parsed.data.due_date ?? null,
    priority: "medium",
    source: "user",
    sort_order: 1000,
  });
  if (error) return { error: "We couldn't save the follow-up. Please try again." };
  refresh();
  return { ok: true };
}

export async function setFollowUpDone(taskId: string, done: boolean) {
  const { business, supabase } = await context();
  if (!uuid.safeParse(taskId).success) return { error: "Invalid task" };
  const { error } = await supabase
    .from("tasks")
    .update({ status: done ? "done" : "todo" })
    .eq("id", taskId)
    .eq("business_id", business.id);
  if (error) return { error: "Could not update the follow-up." };
  refresh();
  return {};
}

// ---------------------------------------------------------------------------
// Deals
// ---------------------------------------------------------------------------
export async function createDeal(_: FormState, fd: FormData): Promise<FormState> {
  const { user, business, supabase } = await context();
  const parsed = dealSchema.safeParse(formObject(fd));
  if (!parsed.success) return fieldErrors(parsed.error);
  const { data: stage } = await supabase
    .from("crm_stages")
    .select("id, pipeline_id, name")
    .eq("id", parsed.data.stage_id)
    .eq("business_id", business.id)
    .maybeSingle();
  if (!stage) return { error: "Pick a stage for the deal." };
  const { data: top } = await supabase
    .from("crm_deals")
    .select("sort_order")
    .eq("stage_id", stage.id)
    .order("sort_order", { ascending: true })
    .limit(1)
    .maybeSingle();
  const { data: deal, error } = await supabase
    .from("crm_deals")
    .insert({
      ...parsed.data,
      business_id: business.id,
      pipeline_id: stage.pipeline_id,
      sort_order: (top?.sort_order ?? 1) - 1,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error || !deal) return { error: "We couldn't save the deal. Please try again." };
  if (parsed.data.contact_id) {
    await supabase.from("crm_activities").insert({
      business_id: business.id,
      contact_id: parsed.data.contact_id,
      deal_id: deal.id,
      type: "system",
      body: `Deal "${parsed.data.title}" added in ${stage.name}`,
      actor_id: user.id,
    });
  }
  refresh();
  return { ok: true, message: "Deal added." };
}

const moveSchema = z.object({ dealId: uuid, stageId: uuid, sortOrder: z.number().finite() });

export async function moveDeal(dealId: string, stageId: string, sortOrder: number) {
  const { user, business, supabase } = await context();
  const parsed = moveSchema.safeParse({ dealId, stageId, sortOrder });
  if (!parsed.success) return { error: "Invalid move" };
  const [{ data: deal }, { data: stage }] = await Promise.all([
    supabase.from("crm_deals").select("id, title, stage_id, pipeline_id, contact_id").eq("id", dealId).eq("business_id", business.id).maybeSingle(),
    supabase.from("crm_stages").select("id, name, pipeline_id").eq("id", stageId).eq("business_id", business.id).maybeSingle(),
  ]);
  if (!deal || !stage || stage.pipeline_id !== deal.pipeline_id) return { error: "That stage isn't in this pipeline." };
  const { error } = await supabase.from("crm_deals").update({ stage_id: stageId, sort_order: sortOrder }).eq("id", dealId);
  if (error) return { error: "Could not move the deal." };
  if (deal.stage_id !== stageId) {
    await supabase.from("crm_activities").insert({
      business_id: business.id,
      contact_id: deal.contact_id,
      deal_id: deal.id,
      type: "system",
      body: `Deal "${deal.title}" moved to ${stage.name}`,
      actor_id: user.id,
    });
  }
  refresh();
  return {};
}

export async function deleteDeal(dealId: string) {
  const { business, supabase } = await context();
  if (!uuid.safeParse(dealId).success) return { error: "Invalid deal" };
  const { error } = await supabase.from("crm_deals").delete().eq("id", dealId).eq("business_id", business.id);
  if (error) return { error: "Could not delete the deal." };
  refresh();
  return {};
}

// ---------------------------------------------------------------------------
// CSV import
// ---------------------------------------------------------------------------
export interface ImportResult {
  error?: string;
  created?: number;
  skippedDuplicates?: number;
  invalid?: { row: number; reason: string; label: string }[];
}

const MAX_IMPORT = 5000;

export async function importContacts(rows: unknown[]): Promise<ImportResult> {
  const { user, business, supabase } = await context();
  if (!Array.isArray(rows) || rows.length === 0) return { error: "No rows to import." };
  if (rows.length > MAX_IMPORT) return { error: `Import up to ${MAX_IMPORT.toLocaleString()} contacts at a time.` };

  // Emails already in the CRM (paged so large lists are covered).
  const existing = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase
      .from("crm_contacts")
      .select("email")
      .eq("business_id", business.id)
      .not("email", "is", null)
      .range(from, from + 999);
    for (const r of data ?? []) existing.add(String(r.email).toLowerCase());
    if (!data || data.length < 1000) break;
  }

  const invalid: NonNullable<ImportResult["invalid"]> = [];
  const toInsert: Record<string, unknown>[] = [];
  let skippedDuplicates = 0;
  rows.forEach((raw, i) => {
    const parsed = contactSchema.safeParse(raw);
    if (!parsed.success) {
      const r = (raw ?? {}) as Record<string, string>;
      invalid.push({ row: i + 2, reason: parsed.error.issues[0]?.message ?? "Invalid", label: contactName(r) });
      return;
    }
    const email = parsed.data.email;
    if (email) {
      if (existing.has(email)) {
        skippedDuplicates++;
        return;
      }
      existing.add(email);
    }
    toInsert.push({ ...parsed.data, business_id: business.id, created_by: user.id });
  });

  let created = 0;
  for (let i = 0; i < toInsert.length; i += 500) {
    const chunk = toInsert.slice(i, i + 500);
    const { error } = await supabase.from("crm_contacts").insert(chunk);
    if (error) return { error: `Import stopped after ${created} contacts. Please try again.`, created, skippedDuplicates, invalid };
    created += chunk.length;
  }
  if (created) {
    await supabase.from("activity_log").insert({ business_id: business.id, actor_id: user.id, action: "contacts_imported", details: { created } });
  }
  refresh();
  return { created, skippedDuplicates, invalid: invalid.slice(0, 50) };
}
