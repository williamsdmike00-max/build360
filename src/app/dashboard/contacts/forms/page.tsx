import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { requireUser, getPrimaryBusiness } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { defaultFields, defaultSuccess, optionalFields, leadEmbeds, type LeadFields } from "@/lib/crm/lead-forms";
import { changeForm } from "./actions";

export const metadata = { title: "Lead forms" };

type LeadForm = {
  id: string; name: string; enabled: boolean; fields: LeadFields;
  tags: string[]; stage_id: string | null; success_message: string;
};
type Stage = { id: string; name: string; pipeline_id: string };

function Editor({ form, stages }: { form?: LeadForm; stages: Stage[] }) {
  return (
    <form action={changeForm.bind(null, "save", form?.id ?? null)} className="mt-5 grid gap-5 text-sm">
      <label>Public form name
        <Input name="name" required maxLength={89} defaultValue={form?.name} placeholder="Request a quote" />
      </label>
      <fieldset className="flex flex-wrap gap-5">
        <legend className="mb-2">Name and email are required. Choose any optional fields.</legend>
        {optionalFields.map((key) => (
          <label key={key} className="capitalize">
            <input type="checkbox" name={key} defaultChecked={(form?.fields ?? defaultFields)[key]} /> {key}
          </label>
        ))}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>Deal stage
          <Select name="stage_id" defaultValue={form?.stage_id ?? ""}>
            <option value="">First stage of default pipeline</option>
            {stages.map((stage) => <option key={stage.id} value={stage.id}>{stage.name}</option>)}
          </Select>
        </label>
        <label>Contact tags (comma separated)
          <Input name="tags" defaultValue={form?.tags.join(", ")} placeholder="website, quote" />
        </label>
      </div>
      <label>Confirmation message
        <Textarea name="success_message" required maxLength={500} defaultValue={form?.success_message ?? defaultSuccess} />
      </label>
      <Button type="submit" className="justify-self-start">{form ? "Save changes" : "Create form"}</Button>
    </form>
  );
}

export default async function FormsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const db = await createClient();
  const [forms, pipelines, stages] = await Promise.all([
    db.from("crm_lead_forms").select("id,name,enabled,fields,tags,stage_id,success_message")
      .eq("business_id", business.id).order("created_at", { ascending: false }).returns<LeadForm[]>(),
    db.from("crm_pipelines").select("id,name").eq("business_id", business.id).order("sort_order"),
    db.from("crm_stages").select("id,name,pipeline_id").eq("business_id", business.id).order("sort_order").returns<Stage[]>(),
  ]);
  if (forms.error || pipelines.error || stages.error) throw new Error("Unable to load lead forms.");
  const choices = pipelines.data.flatMap((p) => stages.data.filter((s) => s.pipeline_id === p.id)
    .map((s) => ({ ...s, name: `${p.name} / ${s.name}` })));
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <Link className="kicker underline" href="/dashboard/contacts">Contacts</Link>
        <h1 className="display mt-3 text-5xl">Lead forms</h1>
        <p className="mt-3 text-muted-foreground">Each submission adds a deal and a note to the contact’s timeline.</p>
      </header>
      {(await searchParams).error && <p role="alert">We couldn’t save your change. Check the form and try again.</p>}
      {!process.env.LEAD_FORM_IP_SALT && <p role="alert">Lead capture is unavailable until the server secret is configured.</p>}
      <details className="border border-rule bg-card p-6" open={!forms.data.length}>
        <summary className="cursor-pointer font-display text-2xl">New lead form</summary>
        <Editor stages={choices} />
      </details>
      {forms.data.map((form) => {
        const { link, iframe, html } = leadEmbeds(site, form.id, form.fields);
        return (
          <section key={form.id} className="space-y-5 border border-rule bg-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="kicker">{form.enabled ? "Enabled" : "Disabled"}</p>
                <h2 className="mt-2 break-all font-display text-2xl">{form.name}</h2>
              </div>
              <form action={changeForm.bind(null, form.enabled ? "disable" : "enable", form.id)}>
                <Button variant="outline" size="sm">{form.enabled ? "Disable" : "Enable"}</Button>
              </form>
            </div>
            <a className="block break-all text-sm underline" href={link} target="_blank" rel="noreferrer">{link}</a>
            <details>
              <summary className="cursor-pointer">Embed on your website</summary>
              <div className="mt-4 grid gap-4 text-sm">
                <label>Iframe<Textarea readOnly className="font-mono text-xs" value={iframe} /></label>
                <label>HTML form (keep the script to verify submission time)
                  <Textarea readOnly rows={9} className="font-mono text-xs" value={html} />
                </label>
              </div>
            </details>
            <details>
              <summary className="cursor-pointer">Edit form</summary>
              <Editor form={form} stages={choices} />
            </details>
            <details>
              <summary className="cursor-pointer text-sm text-destructive">Delete form</summary>
              <form className="mt-3 space-y-3 text-sm" action={changeForm.bind(null, "delete", form.id)}>
                <p>This permanently removes the form and its link. Existing contacts and deals stay in your CRM.</p>
                <Button variant="destructive" size="sm">Confirm deletion</Button>
              </form>
            </details>
          </section>
        );
      })}
    </div>
  );
}
