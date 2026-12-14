"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser, getPrimaryBusiness } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formSettings, formIdSchema } from "@/lib/crm/lead-forms";
import { proofDigest } from "@/lib/crm/lead-signature";

const path = "/dashboard/contacts/forms";

export async function changeForm(action: "save" | "enable" | "disable" | "delete", id: string | null, fd: FormData) {
  const user = await requireUser();
  const business = await getPrimaryBusiness(user.id);
  if (!business) redirect("/onboarding");
  const db = await createClient();
  const fail = () => redirect(path + "?error=1");
  if (id !== null && !formIdSchema.safeParse(id).success) return fail();
  const forms = db.from("crm_lead_forms");
  if (action === "save") {
    const parsed = formSettings.safeParse(Object.fromEntries(fd));
    if (!parsed.success) return fail();
    let pipeline_id = null;
    if (parsed.data.stage_id) {
      const { data } = await db.from("crm_stages").select("pipeline_id")
        .eq("business_id", business.id).eq("id", parsed.data.stage_id).single();
      if (!data) return fail();
      pipeline_id = data.pipeline_id;
    }
    const secret = process.env.LEAD_FORM_IP_SALT;
    if (!secret) return fail();
    const formId = id ?? crypto.randomUUID();
    const row = { ...parsed.data, pipeline_id, proof_digest: proofDigest(secret, formId) };
    const query = id
      ? forms.update(row).eq("id", id).eq("business_id", business.id)
      : forms.insert({ ...row, id: formId, business_id: business.id });
    const { error } = await query.select("id").single();
    if (error) return fail();
  } else {
    if (!id || !["enable", "disable", "delete"].includes(action)) return fail();
    const query = action === "delete" ? forms.delete() : forms.update({ enabled: action === "enable" });
    const { error } = await query.eq("business_id", business.id).eq("id", id).select("id").single();
    if (error) return fail();
  }
  revalidatePath(path);
  redirect(path);
}
