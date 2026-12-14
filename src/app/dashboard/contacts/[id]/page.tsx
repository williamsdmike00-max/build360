import { TaskCheckbox } from "@/app/dashboard/task-checkbox";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import { ContactForm } from "@/components/crm/contact-form";
import { DealForm } from "@/components/crm/deal-form";
import { DeleteButton } from "@/components/crm/delete-button";
import { ActivityForm, FollowUpForm } from "@/components/crm/timeline-forms";
import { createClient } from "@/lib/supabase/server";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { formatMoney } from "@/lib/finance/decimal";
import { CONTACT_STATUSES, contactName } from "@/lib/crm/schemas";
import { deleteContact, updateContact } from "../../crm-actions";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { enrollContact } from "../sequences/actions";
import { SendingNotice } from "../sequences/sending-notice";

export const metadata: Metadata = { title: "Contact" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPE_LABEL: Record<string, string> = { note: "Note", call: "Call", email: "Email", meeting: "Meeting", system: "Update" };
const STATUS_LABEL = Object.fromEntries(CONTACT_STATUSES.map((s) => [s.value, s.label]));

export default async function ContactPage({ params, searchParams }: PageProps<"/dashboard/contacts/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const supabase = await createClient();

  const { data: contact } = await supabase.from("crm_contacts").select("*").eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!contact) notFound();

  const [{ data: activities }, { data: followUps }, { data: deals }, { data: stages }, sequences, enrolled] = await Promise.all([
    supabase.from("crm_activities").select("id, type, body, created_at").eq("contact_id", id).order("created_at", { ascending: false }).limit(100),
    supabase.from("tasks").select("id, title, updated_at, due_date, status").eq("contact_id", id).order("status").order("due_date", { ascending: true, nullsFirst: false }),
    supabase.from("crm_deals").select("id, title, value, closed_at, crm_stages(name, kind)").eq("contact_id", id).order("created_at", { ascending: false }),
    supabase.from("crm_stages").select("id, name, sort_order").eq("business_id", business.id).order("sort_order"),
    supabase.from("crm_sequences").select("id,name").eq("business_id", business.id).eq("enabled", true).order("name"),
    supabase.from("crm_sequence_enrollments").select("sequence_id,status,crm_sequences(name)")
      .eq("business_id", business.id).eq("contact_id", id)
      .returns<{ sequence_id: string; status: string; crm_sequences: { name: string } }[]>(),
  ]);

  const { enrollment } = await searchParams;
  const available = sequences.data?.filter((s) => !enrolled.data?.some((e) => e.sequence_id === s.id));
  const name = contactName(contact);
  const currency = business.currency ?? "USD";
  const today = new Date().toISOString().slice(0, 10);
  const update = updateContact.bind(null, contact.id);
  const remove = deleteContact.bind(null, contact.id);

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div>
        <Link href="/dashboard/contacts" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> All contacts
        </Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="kicker mb-3">
              {STATUS_LABEL[contact.status]}
              {contact.source ? ` · ${contact.source}` : ""}
            </p>
            <h1 className="display text-5xl leading-none">{name}</h1>
            {contact.company && (contact.first_name || contact.last_name) && <p className="mt-3 text-muted-foreground">{contact.company}</p>}
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-2 underline-offset-4 hover:underline">
                  <Mail className="size-4" strokeWidth={1.5} /> {contact.email}
                </a>
              )}
              {contact.phone && (
                <a href={`tel:${contact.phone}`} className="inline-flex items-center gap-2 underline-offset-4 hover:underline">
                  <Phone className="size-4" strokeWidth={1.5} /> {contact.phone}
                </a>
              )}
            </div>
            {(contact.tags ?? []).length > 0 && (
              <p className="mt-3 flex flex-wrap gap-3">
                {contact.tags.map((t: string) => (
                  <Link key={t} href={`/dashboard/contacts?tag=${encodeURIComponent(t)}`} className="font-mono text-xs text-muted-foreground hover:text-foreground">
                    #{t}
                  </Link>
                ))}
              </p>
            )}
          </div>
          <DeleteButton onDelete={remove} label="Delete contact" />
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-10">
          <section className="space-y-5">
            <h2 className="kicker">Log activity</h2>
            <ActivityForm contactId={contact.id} />
          </section>

          <section className="space-y-4">
            <h2 className="kicker">Timeline</h2>
            {(activities ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No activity yet.</p>
            ) : (
              <ol className="border-l border-rule">
                {(activities ?? []).map((a) => (
                  <li key={a.id} className="relative pb-6 pl-6 last:pb-0">
                    <span aria-hidden className={`absolute -left-[3px] top-1.5 size-[5px] ${a.type === "system" ? "bg-muted-foreground" : "bg-gold"}`} />
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      {TYPE_LABEL[a.type]} · {new Date(a.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                    <p className={`mt-1 whitespace-pre-wrap text-sm ${a.type === "system" ? "text-muted-foreground" : ""}`}>{a.body}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <details className="group border-t border-rule pt-6">
            <summary className="kicker cursor-pointer list-none">Edit details <span className="group-open:hidden">+</span><span className="hidden group-open:inline">−</span></summary>
            <div className="mt-6">
              <ContactForm action={update} defaults={contact} submitLabel="Save changes" idPrefix="edit" />
            </div>
          </details>
        </div>

        <aside className="space-y-10">
          <section className="space-y-4 text-sm">
            <h2 className="kicker"><Link className="underline" href="/dashboard/contacts/sequences">Email sequences</Link></h2>
            {enrollment === "added" && <p role="status">Contact added to the sequence.</p>}
            {enrollment === "failed" && <p role="alert">Could not enroll this contact. Check their email and sequence status.</p>}
            {enrolled.data?.map((e) => (
              <p key={e.sequence_id} className="flex justify-between gap-3">
                <Link className="break-all underline" href={`/dashboard/contacts/sequences?sequence=${e.sequence_id}`}>{e.crm_sequences.name}</Link>
                <span className="text-muted-foreground">{e.status}</span>
              </p>
            ))}
            {contact.unsubscribed_at ? <p>This contact has unsubscribed from email.</p>
              : !contact.email ? <p>Add an email address to enroll this contact.</p>
              : sequences.error || enrolled.error ? <p>Unable to load sequences.</p>
              : available?.length ? (
                <>
                  <SendingNotice />
                  <form action={enrollContact.bind(null, contact.id)} className="space-y-3">
                    <Select name="sequence" aria-label="Email sequence" required defaultValue="">
                      <option value="" disabled>Choose a sequence</option>
                      {available.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </Select>
                    <Button variant="outline" size="sm">Add to sequence</Button>
                  </form>
                </>
              ) : <p>No enabled sequences available for this contact.</p>}
          </section>

          <section className="space-y-4">
            <h2 className="kicker">Follow-ups</h2>
            {(followUps ?? []).length > 0 && (
              <ul className="divide-y border-y border-border">
                {(followUps ?? []).map((t) => {
                  const done = t.status === "done";
                  const overdue = !done && t.due_date && t.due_date < today;
                  return (
                    <li key={t.id} className="flex gap-3 py-3 text-sm">
                      <TaskCheckbox businessId={business.id} updatedAt={t.updated_at} id={t.id} done={done} title={t.title} />
                      <div>
                        <p className={done ? "text-muted-foreground line-through" : "font-medium"}>{t.title}</p>
                        {t.due_date && (
                          <p className={`text-xs ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
                            {overdue ? "Overdue · " : "Due "}
                            {new Date(`${t.due_date}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            <FollowUpForm contactId={contact.id} />
          </section>

          <section className="space-y-4">
            <h2 className="kicker">Deals</h2>
            {(deals ?? []).length > 0 && (
              <ul className="divide-y border-y border-border">
                {(deals ?? []).map((d) => {
                  const stage = (Array.isArray(d.crm_stages) ? d.crm_stages[0] : d.crm_stages) as { name: string; kind: string } | null;
                  return (
                    <li key={d.id} className="flex items-baseline justify-between gap-3 py-3 text-sm">
                      <div>
                        <Link href="/dashboard/pipeline" className="font-medium underline-offset-4 hover:underline">
                          {d.title}
                        </Link>
                        <p className={`text-xs ${stage?.kind === "won" ? "text-gold" : "text-muted-foreground"}`}>{stage?.name}</p>
                      </div>
                      <span className="num">{d.value != null ? formatMoney(d.value, currency) : "—"}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            <details className="group">
              <summary className="cursor-pointer list-none text-sm underline underline-offset-4">Add a deal for {name}</summary>
              <div className="mt-4">
                <DealForm stages={(stages ?? []).map((s) => ({ id: s.id, name: s.name }))} contacts={[{ id: contact.id, name }]} defaultContactId={contact.id} />
              </div>
            </details>
          </section>
        </aside>
      </div>
    </div>
  );
}
