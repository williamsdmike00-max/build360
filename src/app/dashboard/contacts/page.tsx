import { TaskCheckbox } from "@/app/dashboard/task-checkbox";
import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ContactForm } from "@/components/crm/contact-form";
import { createClient } from "@/lib/supabase/server";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { CONTACT_STATUSES, contactName } from "@/lib/crm/schemas";
import { createContact } from "../crm-actions";

export const metadata: Metadata = { title: "Contacts" };

const PAGE_SIZE = 50;
const STATUS_LABEL = Object.fromEntries(CONTACT_STATUSES.map((s) => [s.value, s.label]));

/** Strip characters that have meaning in PostgREST filter strings. */
const cleanSearch = (q: string) => q.replace(/[,()*%\\:"']/g, " ").trim().slice(0, 80);

function relative(date: string) {
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return new Date(date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default async function ContactsPage({ searchParams }: PageProps<"/dashboard/contacts">) {
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? cleanSearch(sp.q) : "";
  const status = typeof sp.status === "string" && STATUS_LABEL[sp.status] ? sp.status : "";
  const tag = typeof sp.tag === "string" ? sp.tag.trim().toLowerCase().slice(0, 40) : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const adding = sp.new === "1";

  const supabase = await createClient();
  let query = supabase
    .from("crm_contacts")
    .select("id, first_name, last_name, email, phone, company, status, tags, last_activity_at", { count: "exact" })
    .eq("business_id", business.id)
    .order("last_activity_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) {
    const like = `%${q}%`;
    query = query.or(["first_name", "last_name", "email", "phone", "company"].map((c) => `${c}.ilike.${like}`).join(","));
  }
  if (status) query = query.eq("status", status);
  if (tag) query = query.contains("tags", [tag]);

  const today = new Date().toISOString().slice(0, 10);
  const [{ data: contacts, count }, { count: leads }, { count: customers }, { data: followUps }] = await Promise.all([
    query,
    supabase.from("crm_contacts").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("status", "lead"),
    supabase.from("crm_contacts").select("id", { count: "exact", head: true }).eq("business_id", business.id).eq("status", "customer"),
    supabase
      .from("tasks")
      .select("id, title, updated_at, due_date, contact_id, crm_contacts(first_name, last_name, email, phone, company)")
      .eq("business_id", business.id)
      .not("contact_id", "is", null)
      .neq("status", "done")
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(8),
  ]);
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (overrides: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q, status, tag, page: undefined as number | undefined, ...overrides };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, String(v));
    const s = p.toString();
    return s ? `?${s}` : "";
  };
  const filtered = !!(q || status || tag);

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="kicker mb-3">CRM</p>
          <h1 className="display text-5xl leading-none">Contacts</h1>
          <p className="mt-3 text-muted-foreground">Every lead and customer, with their history and your next step.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard/contacts/sequences">Email sequences</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/contacts/forms">Lead forms</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/contacts/import">
              <Upload /> Import CSV
            </Link>
          </Button>
          <Button asChild>
            <Link href={adding ? "/dashboard/contacts" : "/dashboard/contacts?new=1"}>
              <Plus /> Add contact
            </Link>
          </Button>
        </div>
      </div>

      {adding && (
        <section className="border border-rule bg-card p-6">
          <h2 className="mb-5 font-display text-2xl">New contact</h2>
          <ContactForm action={createContact} submitLabel="Save contact" idPrefix="new" />
        </section>
      )}

      <div className="grid border border-rule bg-card sm:grid-cols-3">
        {[
          ["Total contacts", total, "in your CRM"],
          ["Leads", leads ?? 0, "not yet buying"],
          ["Customers", customers ?? 0, "have bought from you"],
        ].map(([label, value, hint], i) => (
          <div key={String(label)} className="border-b border-border p-5 sm:border-b-0 sm:border-r [&:last-child]:border-r-0">
            <p className="kicker">{label}</p>
            <p className="num mt-3 text-[1.7rem] leading-none">{i === 0 ? (filtered ? "—" : total) : value}</p>
            <p className="mt-2 text-xs text-muted-foreground">{i === 0 && filtered ? "clear filters to see the total" : hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-10 lg:grid-cols-[1fr_18rem]">
        <section className="min-w-0 space-y-4">
          <form className="grid gap-4 sm:grid-cols-[1fr_10rem_auto] sm:items-end" role="search">
            <div>
              <label htmlFor="q" className="sr-only">Search contacts</label>
              <Input id="q" name="q" defaultValue={q} placeholder="Search name, email, phone or company" />
            </div>
            <div>
              <label htmlFor="status" className="sr-only">Status</label>
              <Select id="status" name="status" defaultValue={status}>
                <option value="">All statuses</option>
                {CONTACT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
            {tag && <input type="hidden" name="tag" value={tag} />}
            <Button type="submit" variant="outline">Search</Button>
          </form>
          {tag && (
            <p className="text-sm">
              Tagged <span className="font-mono">{tag}</span>.{" "}
              <Link className="underline" href={`/dashboard/contacts${qs({ tag: undefined })}`}>
                Clear tag
              </Link>
            </p>
          )}

          {(contacts ?? []).length === 0 ? (
            <div className="border border-dashed border-rule px-6 py-12 text-center">
              <p className="font-display text-xl">{filtered ? "No contacts match." : "No contacts yet."}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                {filtered ? "Try a different search." : "Add your first lead, or import your list from GoHighLevel or a spreadsheet."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-rule">
                  <tr>
                    {["Name", "Contact", "Status", "Tags", "Last activity"].map((h) => (
                      <th key={h} scope="col" className="kicker px-4 py-3 font-normal">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(contacts ?? []).map((c) => (
                    <tr key={c.id} className="hover:bg-muted/40">
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/contacts/${c.id}`} className="font-medium underline-offset-4 hover:underline">
                          {contactName(c)}
                        </Link>
                        {c.company && (c.first_name || c.last_name) && <p className="text-xs text-muted-foreground">{c.company}</p>}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {c.email && <p className="truncate">{c.email}</p>}
                        {c.phone && <p>{c.phone}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={c.status === "customer" ? "gold" : "default"}>{STATUS_LABEL[c.status]}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-x-2 gap-y-1">
                          {(c.tags ?? []).slice(0, 4).map((t: string) => (
                            <Link key={t} href={`/dashboard/contacts${qs({ tag: t })}`} className="font-mono text-[11px] text-muted-foreground hover:text-foreground">
                              #{t}
                            </Link>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{relative(c.last_activity_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pages > 1 && (
            <nav aria-label="Pages" className="flex items-center justify-between text-sm">
              {page > 1 ? <Link className="underline" href={`/dashboard/contacts${qs({ page: page - 1 })}`}>Previous</Link> : <span />}
              <span className="font-mono text-xs text-muted-foreground">
                Page {page} of {pages}
              </span>
              {page < pages ? <Link className="underline" href={`/dashboard/contacts${qs({ page: page + 1 })}`}>Next</Link> : <span />}
            </nav>
          )}
        </section>

        <aside className="space-y-4">
          <h2 className="kicker">Follow-ups due</h2>
          {(followUps ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing scheduled. Add follow-ups from a contact&apos;s page.</p>
          ) : (
            <ul className="divide-y border-y border-border">
              {(followUps ?? []).map((t) => {
                const overdue = t.due_date && t.due_date < today;
                const c = (Array.isArray(t.crm_contacts) ? t.crm_contacts[0] : t.crm_contacts) as Parameters<typeof contactName>[0] | null;
                return (
                  <li key={t.id} className="flex gap-3 py-3 text-sm">
                    <TaskCheckbox businessId={business.id} updatedAt={t.updated_at} id={t.id} done={false} title={t.title} />
                    <div className="min-w-0">
                      <p className="font-medium">{t.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        <Link href={`/dashboard/contacts/${t.contact_id}`} className="underline-offset-4 hover:underline">
                          {c ? contactName(c) : "Contact"}
                        </Link>
                        {t.due_date && (
                          <span className={overdue ? "text-destructive" : undefined}>
                            {" · "}
                            {overdue ? "Overdue " : "Due "}
                            {new Date(`${t.due_date}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </span>
                        )}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
