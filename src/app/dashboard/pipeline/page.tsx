import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { formatMoney } from "@/lib/finance/decimal";
import { contactName } from "@/lib/crm/schemas";
import { DealForm } from "@/components/crm/deal-form";
import { PipelineBoard, type BoardDeal, type BoardStage } from "@/components/crm/pipeline-board";

export const metadata: Metadata = { title: "Pipeline" };

export default async function PipelinePage({ searchParams }: PageProps<"/dashboard/pipeline">) {
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const sp = await searchParams;
  const supabase = await createClient();

  const { data: pipeline } = await supabase
    .from("crm_pipelines")
    .select("id, name")
    .eq("business_id", business.id)
    .order("sort_order")
    .limit(1)
    .maybeSingle();

  if (!pipeline) {
    return (
      <div className="mx-auto max-w-3xl">
        <p className="kicker mb-3">CRM</p>
        <h1 className="display text-5xl leading-none">Pipeline</h1>
        <p className="mt-6 text-muted-foreground">Your pipeline isn&apos;t set up yet. Refresh in a moment, or contact support if this keeps happening.</p>
      </div>
    );
  }

  const [{ data: stages }, { data: deals }, { data: contacts }] = await Promise.all([
    supabase.from("crm_stages").select("id, name, kind").eq("pipeline_id", pipeline.id).order("sort_order"),
    supabase
      .from("crm_deals")
      .select("id, title, value, stage_id, sort_order, expected_close, contact_id, closed_at, crm_contacts(first_name, last_name, email, phone, company)")
      .eq("pipeline_id", pipeline.id)
      .order("sort_order")
      .limit(1000),
    supabase
      .from("crm_contacts")
      .select("id, first_name, last_name, email, phone, company")
      .eq("business_id", business.id)
      .order("last_activity_at", { ascending: false })
      .limit(500),
  ]);

  const stageList = (stages ?? []) as BoardStage[];
  const kindOf = new Map(stageList.map((s) => [s.id, s.kind]));
  const boardDeals: BoardDeal[] = (deals ?? []).map((d) => {
    const c = (Array.isArray(d.crm_contacts) ? d.crm_contacts[0] : d.crm_contacts) as Parameters<typeof contactName>[0] | null;
    return {
      id: d.id,
      title: d.title,
      value: d.value == null ? null : Number(d.value),
      stage_id: d.stage_id,
      sort_order: Number(d.sort_order),
      expected_close: d.expected_close,
      contact_id: d.contact_id,
      contact_name: c ? contactName(c) : null,
    };
  });

  const currency = business.currency ?? "USD";
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const open = boardDeals.filter((d) => kindOf.get(d.stage_id) === "open");
  const openValue = open.reduce((s, d) => s + (d.value ?? 0), 0);
  const wonThisMonth = (deals ?? []).filter((d) => kindOf.get(d.stage_id) === "won" && d.closed_at && d.closed_at >= monthStart);
  const wonValue = wonThisMonth.reduce((s, d) => s + Number(d.value ?? 0), 0);
  const won = boardDeals.filter((d) => kindOf.get(d.stage_id) === "won").length;
  const lost = boardDeals.filter((d) => kindOf.get(d.stage_id) === "lost").length;
  const winRate = won + lost >= 3 ? `${Math.round((won / (won + lost)) * 100)}%` : null;
  const adding = sp.new === "1" || boardDeals.length === 0;

  const kpis: [string, string, string][] = [
    ["Open pipeline", formatMoney(openValue, currency), `${open.length} open ${open.length === 1 ? "deal" : "deals"}`],
    ["Won this month", formatMoney(wonValue, currency), `${wonThisMonth.length} ${wonThisMonth.length === 1 ? "deal" : "deals"}`],
    ["Win rate", winRate ?? "—", winRate ? `${won} won, ${lost} lost` : "Shows after 3 closed deals"],
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="kicker mb-3">CRM</p>
          <h1 className="display text-5xl leading-none">{pipeline.name}</h1>
          <p className="mt-3 text-muted-foreground">Drag deals between stages as they move. Values are what each deal is worth to you.</p>
        </div>
      </div>

      <div className="grid border border-rule bg-card sm:grid-cols-3">
        {kpis.map(([label, value, hint]) => (
          <div key={label} className="border-b border-border p-5 sm:border-b-0 sm:border-r [&:last-child]:border-r-0">
            <p className="kicker">{label}</p>
            <p className="num mt-3 text-[1.7rem] leading-none">{value}</p>
            <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
          </div>
        ))}
      </div>

      <details className="group border-y border-rule py-5" open={adding}>
        <summary className="kicker cursor-pointer list-none">
          Add a deal <span className="group-open:hidden">+</span>
          <span className="hidden group-open:inline">−</span>
        </summary>
        <div className="mt-6">
          <DealForm
            stages={stageList.map((s) => ({ id: s.id, name: s.name }))}
            contacts={(contacts ?? []).map((c) => ({ id: c.id, name: contactName(c) }))}
          />
        </div>
      </details>

      <PipelineBoard stages={stageList} deals={boardDeals} currency={currency} />
    </div>
  );
}
