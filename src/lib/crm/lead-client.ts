import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "@/lib/supabase/env";

// No session cookies, even when a dashboard user previews a form.
export function leadClient() {
  const env = getSupabaseEnv();
  if (!env) throw new Error("Supabase is not configured.");
  return createClient(env.url, env.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
