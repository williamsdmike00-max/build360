"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { changeItems, snapshotFields, taskSchema, taskStatus } from "@/lib/workspace/planning";
import { schemas } from "@/lib/workspace/schemas";
import { planChange, updatePlan, type PlanData } from "@/lib/workspace/plan-editor";
import { getRecord, saveRecord } from "@/lib/workspace/store";
import { areas, type TrackerModule } from "@/lib/workspace/trackers";

async function context() {
  const user = await requireUser();
  const business = await getPrimaryBusiness(user.id);
  if (!business) redirect("/onboarding");
  return { business, supabase: await createClient() };
}

type SaveResult = { error?: string; revision?: number };

const conflict = { error: "This changed elsewhere, reload to see the latest" };
const failure = { error: "We couldn't save your changes. Please try again." };

export async function saveForecast(data: unknown, revision: number): Promise<SaveResult> {
  const { business } = await context();
  const draft = schemas.forecast.safeParse(data);
  if (!draft.success) return { error: "Check your scenario names, months and amounts." };
  try {
    const saved = await saveRecord(business.id, "forecast", draft.data, revision);
    if (!saved.ok) return conflict;
    revalidatePath("/dashboard/financial-center");
    return { revision: saved.record.revision };
  } catch {
    return failure;
  }
}

export async function saveBusinessPlan(input: unknown, revision: number): Promise<
  { error: string } | { data: PlanData; revision: number }
> {
  const { business } = await context();
  const parsed = planChange.safeParse(input);
  if (!parsed.success) return { error: "Check the plan sections and required takeaway fields." };
  try {
    const current = await getRecord(business.id, "business-plan");
    if ((current?.revision ?? 0) !== revision) return conflict;
    const next = updatePlan(current?.data ?? { plan: {} }, parsed.data, new Date().toISOString());
    const saved = await saveRecord(business.id, "business-plan", next, revision);
    if (!saved.ok) return conflict;
    revalidatePath("/dashboard/business-plan", "layout");
    return { data: saved.record.data, revision: saved.record.revision };
  } catch (error) {
    if (error instanceof RangeError) return { error: "Storage is full. Shorten the plan or remove takeaways before saving." };
    return failure;
  }
}

export async function saveAssessment(data: unknown, revision: number, snapshot: boolean): Promise<SaveResult> {
  const { business, supabase } = await context();
  const draft = schemas.assessment.safeParse(data);
  if (typeof snapshot !== "boolean" || !draft.success) return { error: "Check your assessment fields and try again." };

  try {
    const saved = await saveRecord(business.id, "assessment", draft.data, revision);
    if (!saved.ok) return conflict;
  } catch {
    return failure;
  }
  if (snapshot) {
    const { error } = await supabase.from("assessments").insert({
      business_id: business.id,
      ...snapshotFields(draft.data),
    });
    if (error) {
      revalidatePath("/dashboard/assessment");
      return { revision: revision + 1, error: "Draft saved. The snapshot failed. Try saving a snapshot again." };
    }
  }
  revalidatePath("/dashboard/assessment");
  return { revision: revision + 1 };
}

const itemSchema = schemas.goals.shape.items.element.extend({
  title: z.string().trim().min(1).max(140),
  due: z.union([z.iso.date(), z.literal("")]),
});

const itemChange = z.union([
  z.object({ action: z.literal("save"), item: itemSchema }),
  z.object({ action: z.enum(["toggle", "archive", "delete"]), id: z.uuid() }),
]);

export async function updateTracker(module: TrackerModule, revision: number, input: unknown): Promise<SaveResult> {
  const { business } = await context();
  const change = itemChange.safeParse(input);
  if (typeof module !== "string" || !Object.hasOwn(areas, module) || module === "projects" || !change.success) {
    return { error: "Check your title and due date and try again." };
  }
  try {
    const current = await getRecord(business.id, module);
    if ((current?.revision ?? 0) !== revision) return conflict;
    const next = changeItems(current?.data ?? { items: [] }, change.data);
    const saved = await saveRecord(business.id, module, next, revision);
    if (!saved.ok) return conflict;
  } catch {
    return failure;
  }
  revalidatePath(`/dashboard/${module}`);
  return {};
}

const taskChange = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), id: z.uuid().optional(), fields: taskSchema }),
  z.object({ action: z.literal("status"), id: z.uuid(), status: taskStatus }),
  z.object({ action: z.literal("delete"), id: z.uuid() }),
]);

export async function updateTask(input: unknown): Promise<SaveResult> {
  const { business, supabase } = await context();
  const parsed = taskChange.safeParse(input);
  if (!parsed.success) return { error: "Check the task title, due date and status." };
  const change = parsed.data;
  const tasks = supabase.from("tasks");
  if (change.action === "save" && !change.id) {
    const { error } = await tasks.insert({ ...change.fields, business_id: business.id, source: "user" });
    if (error) return failure;
  } else {
    const query = change.action === "delete"
      ? tasks.delete()
      : tasks.update(change.action === "status" ? { status: change.status } : change.fields);
    const { data, error } = await query.eq("business_id", business.id).eq("id", change.id!).select("id").maybeSingle();
    if (error || !data) return { error: "Could not change this task. Reload and try again." };
  }
  revalidatePath("/dashboard", "layout");
  return {};
}
