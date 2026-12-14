"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const path = "/dashboard/contacts/sequences";
const uuid = z.uuid();
const settings = z.object({
  name: z.string().trim().min(1).max(100),
  trigger: z.union([z.enum(["manual", "any"]), uuid]),
});
const step = z.object({
  delay_days: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(0).max(3650)),
  subject: z.string().trim().min(1).max(200).regex(/^[^\p{Cc}]+$/u),
  body: z.string().trim().min(1).max(20000),
});

async function context() {
  const user = await requireUser();
  const business = await getPrimaryBusiness(user.id);
  if (!business) redirect("/onboarding");
  return { db: await createClient(), business_id: business.id };
}

function finish(id: string | null, failed: boolean) {
  const params = new URLSearchParams();
  if (uuid.safeParse(id).success && id) params.set("sequence", id);
  if (failed) params.set("error", "1");
  else revalidatePath(path);
  redirect(`${path}?${params}`);
}

export async function saveSequence(id: string | null, fd: FormData) {
  const { db, business_id } = await context();
  const parsed = settings.safeParse(Object.fromEntries(fd));
  if (!parsed.success || (id !== null && !uuid.safeParse(id).success)) return finish(id, true);
  const { name, trigger } = parsed.data;
  const row = {
    name, trigger_type: trigger === "manual" ? "manual" : "lead_form",
    form_id: trigger === "manual" || trigger === "any" ? null : trigger,
  };
  const table = db.from("crm_sequences");
  const query = id
    ? table.update(row).eq("business_id", business_id).eq("id", id)
    : table.insert({ ...row, business_id, enabled: false });
  const { data, error } = await query.select("id").single();
  finish(data?.id ?? id, !!error);
}

export async function setEnabled(id: string, enabled: boolean) {
  const { db, business_id } = await context();
  if (!uuid.safeParse(id).success || typeof enabled !== "boolean") return finish(id, true);
  if (enabled) {
    const { data } = await db.from("crm_sequence_steps").select("id")
      .eq("business_id", business_id).eq("sequence_id", id).eq("position", 1).single();
    if (!data) return finish(id, true);
  }
  const { error } = await db.from("crm_sequences").update({ enabled })
    .eq("business_id", business_id).eq("id", id).select("id").single();
  finish(id, !!error);
}

export async function saveStep(sequence_id: string, id: string | null, fd: FormData) {
  const { db, business_id } = await context();
  const parsed = step.safeParse(Object.fromEntries(fd));
  if (!parsed.success || !uuid.safeParse(sequence_id).success || (id !== null && !uuid.safeParse(id).success)) {
    return finish(sequence_id, true);
  }
  const steps = db.from("crm_sequence_steps");
  if (id) {
    const { error } = await steps.update(parsed.data).eq("business_id", business_id)
      .eq("sequence_id", sequence_id).eq("id", id).select("id").single();
    return finish(sequence_id, !!error);
  }
  const last = await steps.select("position").eq("business_id", business_id)
    .eq("sequence_id", sequence_id).order("position", { ascending: false }).limit(1).maybeSingle();
  if (last.error) return finish(sequence_id, true);
  const { error } = await steps.insert({
    business_id, sequence_id, position: (last.data?.position ?? 0) + 1, ...parsed.data,
  });
  finish(sequence_id, !!error);
}

export async function enrollContact(contact: string, fd: FormData) {
  const { db, business_id } = await context();
  if (!uuid.safeParse(contact).success) redirect("/dashboard/contacts");
  const sequence = uuid.safeParse(fd.get("sequence"));
  const back = `/dashboard/contacts/${contact}`;
  if (!sequence.success) redirect(back + "?enrollment=failed");
  const { data, error } = await db.rpc("enroll_crm_contact", {
    p_business: business_id, p_contact: contact, p_sequence: sequence.data,
  });
  if (error || !data) redirect(back + "?enrollment=failed");
  revalidatePath(path);
  revalidatePath(back);
  redirect(back + "?enrollment=added");
}
