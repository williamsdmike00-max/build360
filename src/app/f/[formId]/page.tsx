import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { leadClient } from "@/lib/crm/lead-client";
import { formIdSchema } from "@/lib/crm/lead-forms";
import { leadToken } from "@/lib/crm/lead-signature";

export const metadata = { title: "Contact form", robots: { index: false } };

export default async function PublicForm({ params, searchParams }: {
  params: Promise<{ formId: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const { formId } = await params;
  const { result } = await searchParams;
  if (!formIdSchema.safeParse(formId).success) notFound();
  const { data: form, error } = await leadClient().rpc("get_lead_form", { form_id: formId }).maybeSingle<{
    name: string; fields: import("@/lib/crm/lead-forms").LeadFields; success_message: string;
  }>();
  if (error) throw new Error("Unable to load form.");
  if (!form) notFound();
  const secret = process.env.LEAD_FORM_IP_SALT;
  return (
    <main id="main" className="mx-auto max-w-xl p-4 sm:p-8">
      <section className="space-y-6 border border-rule bg-card p-6">
        <p className="kicker">Get in touch</p>
        <h1 className="display break-words text-4xl">{form.name}</h1>
        {result === "ok" ? (
          <p role="status" className="whitespace-pre-wrap break-words">{form.success_message}</p>
        ) : !secret || result === "limited" ? (
          <p role="alert">This form is temporarily unavailable. Please try again later.</p>
        ) : (
          <form method="post" action={`/api/lead-forms/${formId}`} className="grid gap-4 text-sm">
            {result === "invalid" && <p role="alert">We couldn’t send your details. Check your entries and try again.</p>}
            <input type="hidden" name="token" value={leadToken(secret, formId)} />
            <input hidden name="website" autoComplete="off" tabIndex={-1} />
            <label>Name<Input name="name" autoComplete="name" required maxLength={100} /></label>
            <label>Email<Input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
            {form.fields.phone && <label>Phone (optional)<Input type="tel" name="phone" autoComplete="tel" maxLength={40} /></label>}
            {form.fields.company && <label>Company (optional)<Input name="company" autoComplete="organization" maxLength={200} /></label>}
            {form.fields.message && <label>Message (optional)<Textarea name="message" maxLength={4000} /></label>}
            <Button type="submit">Send</Button>
          </form>
        )}
      </section>
    </main>
  );
}
