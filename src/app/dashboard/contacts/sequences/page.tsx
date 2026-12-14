import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { saveSequence, saveStep, setEnabled } from "./actions";
import { SendingNotice } from "./sending-notice";

export const metadata = { title: "Email sequences" };

type Option = { id: string; name: string };
type Sequence = Option & { enabled: boolean; trigger_type: string; form_id: string | null };
type Step = { id: string; position: number; delay_days: number; subject: string; body: string };
type Recipient = { contact_id: string; crm_contacts: { email: string | null } };
type Enrollment = Recipient & { id: string; current_step: number; status: string; next_send_at: string | null };
type Log = {
  id: string; step_position: number; status: string; error: string | null;
  sent_at: string | null; created_at: string; crm_sequence_enrollments: Recipient;
};

function Settings({ sequence, forms }: { sequence?: Sequence; forms: Option[] }) {
  const trigger = sequence?.trigger_type === "lead_form" ? sequence.form_id ?? "any" : "manual";
  return (
    <form action={saveSequence.bind(null, sequence?.id ?? null)} className="mt-4 grid gap-5 text-sm sm:grid-cols-2">
      <label>Sequence name
        <Input name="name" required maxLength={100} defaultValue={sequence?.name} placeholder="Welcome series" />
      </label>
      <label>Enroll contacts
        <Select name="trigger" defaultValue={trigger}>
          <option value="manual">Manually only</option>
          <option value="any">On any lead form submission</option>
          {forms.map((form) => <option key={form.id} value={form.id}>On submission of {form.name}</option>)}
        </Select>
      </label>
      <Button className="justify-self-start">{sequence ? "Save settings" : "Create sequence"}</Button>
    </form>
  );
}

function StepEditor({ sequence, step }: { sequence: string; step?: Step }) {
  return (
    <form action={saveStep.bind(null, sequence, step?.id ?? null)} className="mt-5 grid gap-5 text-sm">
      <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
        <label>Delay in days
          <Input type="number" name="delay_days" required min={0} max={3650} defaultValue={step?.delay_days ?? 0} />
        </label>
        <label>Subject
          <Input name="subject" required maxLength={200} defaultValue={step?.subject} />
        </label>
      </div>
      <label>Message
        <Textarea name="body" rows={6} required maxLength={20000} defaultValue={step?.body} />
      </label>
      <p className="text-muted-foreground">
        Use <code>{"{{first_name}}"}</code> and <code>{"{{company}}"}</code> in the subject or message.
        We add your business name and an unsubscribe link.
      </p>
      <Button className="justify-self-start">{step ? "Save step" : "Add step"}</Button>
    </form>
  );
}

function recipient(row: Recipient) {
  return <Link className="break-all underline" href={`/dashboard/contacts/${row.contact_id}`}>{row.crm_contacts.email ?? "View contact"}</Link>;
}

function date(value: string) {
  return new Date(value).toISOString().slice(0, 16).replace("T", " ") + " UTC";
}

async function Details({ business, sequence, forms }: { business: string; sequence: Sequence; forms: Option[] }) {
  const db = await createClient();
  const [steps, enrollments, log] = await Promise.all([
    db.from("crm_sequence_steps").select("id,position,delay_days,subject,body")
      .eq("business_id", business).eq("sequence_id", sequence.id).order("position").returns<Step[]>(),
    db.from("crm_sequence_enrollments").select("id,contact_id,current_step,status,next_send_at,crm_contacts(email)")
      .eq("business_id", business).eq("sequence_id", sequence.id)
      .order("next_send_at", { nullsFirst: false }).limit(100).returns<Enrollment[]>(),
    db.from("crm_email_log").select("id,step_position,status,error,sent_at,created_at,crm_sequence_enrollments!inner(contact_id,crm_contacts(email))")
      .eq("business_id", business).eq("crm_sequence_enrollments.sequence_id", sequence.id)
      .order("created_at", { ascending: false }).limit(100).returns<Log[]>(),
  ]);
  if (steps.error || enrollments.error || log.error) throw new Error("Unable to load sequence details.");
  const trigger = sequence.trigger_type === "manual" ? "Manual enrollment"
    : sequence.form_id ? forms.find((f) => f.id === sequence.form_id)?.name : "All lead forms";
  return (
    <div className="min-w-0 space-y-8">
      <section className="space-y-5 border border-rule bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="kicker">{sequence.enabled ? "Enabled" : "Disabled"} · {trigger}</p>
            <h2 className="mt-2 break-all font-display text-3xl">{sequence.name}</h2>
          </div>
          <form action={setEnabled.bind(null, sequence.id, !sequence.enabled)}>
            <Button variant="outline" size="sm" disabled={!sequence.enabled && !steps.data.length}>
              {sequence.enabled ? "Disable" : "Enable"}
            </Button>
          </form>
        </div>
        <details>
          <summary className="cursor-pointer text-sm underline">Edit settings</summary>
          <Settings forms={forms} sequence={sequence} />
        </details>
        <h3 className="kicker">Steps</h3>
        <p className="text-sm text-muted-foreground">
          {!steps.data.length && "Add a step to enable this sequence. "}
          Delays start at confirmation, manual enrollment or after the previous email. Changing a delay keeps existing due dates.
        </p>
        {steps.data.map((step) => (
          <details key={step.id} className="border-t border-rule pt-4">
            <summary className="cursor-pointer break-words">
              <span className="kicker mr-3">Step {step.position} · +{step.delay_days}d</span>{step.subject}
            </summary>
            <StepEditor sequence={sequence.id} step={step} />
          </details>
        ))}
        <details open={!steps.data.length} className="border-t border-rule pt-4">
          <summary className="cursor-pointer font-display text-xl">New step</summary>
          <StepEditor sequence={sequence.id} />
        </details>
      </section>
      <section>
        <h3 className="mb-3 font-display text-2xl">Enrollments</h3>
        <ul className="divide-y border-y border-rule text-sm">
          {!enrollments.data.length && <li className="py-4">No contacts enrolled yet.</li>}
          {enrollments.data.map((e) => (
            <li key={e.id} className="flex flex-wrap justify-between gap-2 py-4">
              {recipient(e)}
              <span>{e.status} · {e.current_step ? "Step " + e.current_step : "Confirmation"}{e.next_send_at && ` · Due ${date(e.next_send_at)}`}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="mb-3 font-display text-2xl">Send log</h3>
        <ul className="divide-y border-y border-rule text-sm">
          {!log.data.length && <li className="py-4">No deliveries attempted yet.</li>}
          {log.data.map((entry) => (
            <li key={entry.id} className="flex flex-wrap justify-between gap-2 py-4">
              {recipient(entry.crm_sequence_enrollments)}
              <span>{entry.status} · {entry.step_position ? "Step " + entry.step_position : "Confirmation"} · {date(entry.sent_at ?? entry.created_at)}</span>
              {entry.error && <p className="w-full break-words text-destructive">{entry.error}</p>}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">Showing up to 100 enrollments and the latest 100 delivery records.</p>
      </section>
    </div>
  );
}

export default async function SequencesPage({ searchParams }: { searchParams: Promise<{ sequence?: string; error?: string }> }) {
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const db = await createClient();
  const now = new Date();
  const [sequences, forms, queue] = await Promise.all([
    db.from("crm_sequences").select("id,name,enabled,trigger_type,form_id").eq("business_id", business.id).order("name").returns<Sequence[]>(),
    db.from("crm_lead_forms").select("id,name").eq("business_id", business.id).order("name").returns<Option[]>(),
    db.from("crm_sequence_enrollments").select("next_send_at,crm_sequences!inner(enabled)", { count: "exact" })
      .eq("business_id", business.id).eq("crm_sequences.enabled", true).lte("next_send_at", now.toISOString())
      .order("next_send_at").limit(1),
  ]);
  if (sequences.error || forms.error || queue.error) throw new Error("Unable to load email sequences.");
  const oldest = queue.data[0]?.next_send_at;
  const minutes = oldest ? Math.floor((now.getTime() - Date.parse(oldest)) / 60000) : 0;
  const params = await searchParams;
  const selected = sequences.data.find((s) => s.id === params.sequence) ?? sequences.data[0];
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header>
        <Link className="kicker underline" href="/dashboard/contacts">Contacts</Link>
        <h1 className="display mt-3 text-5xl">Email sequences</h1>
        <p className="mt-3 text-muted-foreground">Lead form contacts must confirm before follow-ups begin. Manual enrollment requires prior consent.</p>
        <p className="mt-2 text-sm">Queue depth: {queue.count} due now &middot; Oldest pending: {oldest ? minutes + " min" : "None"}</p>
      </header>
      <SendingNotice />
      {params.error && <p role="alert">Could not save your changes. Check your entries and try again.</p>}
      <details className="border border-rule bg-card p-6" open={!selected}>
        <summary className="cursor-pointer font-display text-2xl">New sequence</summary>
        <Settings forms={forms.data} />
      </details>
      {selected && (
        <div className="grid gap-8 lg:grid-cols-[16rem_1fr]">
          <nav aria-label="Email sequences" className="divide-y border-y border-rule self-start">
            {sequences.data.map((s) => (
              <Link key={s.id} href={`?sequence=${s.id}`} aria-current={selected.id === s.id ? "page" : undefined}
                className="block break-words p-4 hover:bg-muted aria-current:bg-card aria-current:shadow-[inset_3px_0_var(--gold)]">
                <span className="kicker mb-1 block">{s.enabled ? "Enabled" : "Disabled"}</span>{s.name}
              </Link>
            ))}
          </nav>
          <Details key={selected.id} sequence={selected} business={business.id} forms={forms.data} />
        </div>
      )}
    </div>
  );
}
