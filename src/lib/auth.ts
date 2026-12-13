import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export type AppRole = "free" | "professional" | "premium" | "team_member" | "support_admin" | "platform_admin";

export interface CurrentUser {
  id: string;
  email: string | null;
  fullName: string | null;
  role: AppRole;
}

/**
 * Data access layer: the single place pages and actions get the signed-in user.
 * Uses getUser(), which verifies the session with Supabase Auth on the server.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  await cookies(); // always request-time
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: profile } = await supabase.from("profiles").select("full_name, role").eq("id", data.user.id).maybeSingle();
  return {
    id: data.user.id,
    email: data.user.email ?? null,
    fullName: profile?.full_name ?? (data.user.user_metadata?.full_name as string | undefined) ?? null,
    role: (profile?.role as AppRole | undefined) ?? "free",
  };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(isSupabaseConfigured() ? "/login" : "/login?error=not_configured");
  return user;
}

const ROLE_RANK: Record<AppRole, number> = {
  free: 0,
  team_member: 0,
  professional: 1,
  premium: 2,
  support_admin: 3,
  platform_admin: 4,
};

/** Server-side plan gate. Use in actions before running paid features. */
export function hasAtLeast(user: CurrentUser, role: AppRole) {
  return ROLE_RANK[user.role] >= ROLE_RANK[role];
}

export const getPrimaryBusiness = cache(async (userId: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  return data;
});
