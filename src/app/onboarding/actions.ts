"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser, getPrimaryBusiness } from "@/lib/auth";
import { businessProfileSchema } from "@/lib/business/profile-schema";
import { buildStarterActionPlan } from "@/lib/business/action-plan";

export interface SaveProfileResult {
  error?: string;
  fieldErrors?: Record<string, string>;
}

/**
 * Save the onboarding profile. First completion also creates the starter
 * action plan. Ownership is enforced both here and by Row Level Security.
 */
export async function saveBusinessProfile(input: unknown): Promise<SaveProfileResult> {
  const user = await requireUser();
  const parsed = businessProfileSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const profile = parsed.data;
  const supabase = await createClient();
  const existing = await getPrimaryBusiness(user.id);
  const now = new Date().toISOString();

  if (existing) {
    const { error } = await supabase
      .from("businesses")
      .update({ ...profile, onboarding_completed_at: existing.onboarding_completed_at ?? now })
      .eq("id", existing.id)
      .eq("owner_id", user.id);
    if (error) return { error: "We couldn't save your changes. Please try again." };
    await supabase.from("activity_log").insert({ business_id: existing.id, actor_id: user.id, action: "profile_updated" });
  } else {
    const { data: created, error } = await supabase
      .from("businesses")
      .insert({ ...profile, owner_id: user.id, onboarding_completed_at: now })
      .select("id")
      .single();
    if (error || !created) return { error: "We couldn't create your business profile. Please try again." };

    const tasks = buildStarterActionPlan(profile).map((t, i) => ({ ...t, business_id: created.id, sort_order: i, source: "system" }));
    if (tasks.length) await supabase.from("tasks").insert(tasks);
    await supabase.from("activity_log").insert({ business_id: created.id, actor_id: user.id, action: "onboarding_completed" });
  }

  revalidatePath("/dashboard", "layout");
  redirect("/dashboard?welcome=1");
}
