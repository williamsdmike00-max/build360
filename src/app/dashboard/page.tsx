import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { createClient } from "@/lib/supabase/server";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { grossProfit, operatingProfit } from "@/lib/finance/calculators";
import { formatMoney } from "@/lib/finance/decimal";
import { isPreRevenue } from "@/lib/business/constants";
import { TaskCheckbox } from "./task-checkbox";

export const metadata: Metadata = { title: "Overview" };

const PRIORITY_BADGE = { high: "gold", medium: "default", low: "default" } as const;
const ACTIVITY_LABEL: Record<string, string> = {
  onboarding_completed: "Business profile created and starter action plan generated",
  profile_updated: "Business profile updated",
  contacts_imported: "Contacts imported",
};

function Kpi({ label, value, hint, missing, text }: { label: string; value?: string | null; hint?: string; missing?: string; text?: boolean }) {
  return (
    <div className="border-b border-border p-5 sm:border-r lg:border-b-0 [&:last-child]:border-r-0">
      <p className="kicker">{label}</p>
      {value != null ? (
        <p className={text ? "mt-3 font-display text-lg leading-snug" : "num mt-3 text-[1.7rem] leading-none"}>{value}</p>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          <span className="text-foreground">Not enough data.</span> {missing}
        </p>
      )}
      {hint && value != null && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default async function OverviewPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const supabase = await createClient();
  const [{ data: tasks }, { data: activity }] = await Promise.all([
    supabase.from("tasks").select("id, title, description, status, priority, updated_at, framework_stage").eq("business_id", business.id).order("sort_order"),
    supabase.from("activity_log").select("id, action, created_at").eq("business_id", business.id).order("created_at", { ascending: false }).limit(5),
  ]);
  const welcome = (await searchParams).welcome === "1";

  const currency = business.currency ?? "USD";
  const fmt = (v: string | number | null | undefined) => (v == null ? null : formatMoney(v, currency));

  // Only compute what the user actually gave us. Never fill gaps with guesses.
  const gp = business.monthly_revenue != null && business.monthly_cogs != null ? grossProfit(business.monthly_revenue, business.monthly_cogs) : null;
  const op =
    gp?.ok && business.monthly_operating_expenses != null ? operatingProfit(gp.value.grossProfit, business.monthly_operating_expenses) : null;
  const preRevenue = isPreRevenue(business.stage);
  const openTasks = (tasks ?? []).filter((t) => t.status !== "done");
  const doneCount = (tasks ?? []).length - openTasks.length;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <p className="kicker mb-3">Overview</p>
        <h1 className="display text-5xl leading-none">Welcome{user.fullName ? `, ${user.fullName.split(" ")[0]}` : ""}.</h1>
        <p className="mt-3 text-muted-foreground">Here&apos;s where {business.name} stands today.</p>
      </div>

      {welcome && (
        <Alert tone="success">
          Your dashboard is ready. We built a starter action plan from your answers. Work through it from the top, and
          add any missing numbers so your dashboard can fill in.
        </Alert>
      )}

      <section aria-labelledby="kpi-heading" className="space-y-3">
        <h2 id="kpi-heading" className="kicker">
          {preRevenue ? "Startup snapshot" : "Monthly financial snapshot"}
        </h2>
        <div className="grid border border-rule bg-card sm:grid-cols-2 lg:grid-cols-4">
          {preRevenue ? (
            <>
              <Kpi label="Startup budget" value={fmt(business.startup_budget)} missing="Add your budget in Account Settings." />
              <Kpi label="Readiness score" value={null} missing="Arrives with the Business Assessment module." />
              <Kpi label="Action plan" value={`${doneCount} / ${(tasks ?? []).length}`} hint="steps done" />
              <Kpi label="Next milestone" text value={openTasks[0]?.title ?? "All caught up"} />
            </>
          ) : (
            <>
              <Kpi label="Monthly revenue" value={fmt(business.monthly_revenue)} missing="Add last month's revenue." />
              <Kpi label="Monthly operating expenses" value={fmt(business.monthly_operating_expenses)} missing="Add your operating expenses." />
              <Kpi
                label="Gross profit"
                value={gp?.ok ? fmt(gp.value.grossProfit) : null}
                hint={gp?.ok && gp.value.grossMarginPct ? `${gp.value.grossMarginPct}% gross margin` : undefined}
                missing="Needs revenue and cost of goods sold."
              />
              <Kpi
                label="Estimated operating profit"
                value={op?.ok ? fmt(op.value.operatingProfit) : null}
                hint="Accounting profit, not cash flow. Based on the numbers you entered."
                missing="Needs revenue, cost of goods sold and operating expenses."
              />
            </>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Your action plan</CardTitle>
            <CardDescription>Prioritized next steps based on your stage and goals.</CardDescription>
          </CardHeader>
          <CardContent>
            {(tasks ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">No tasks yet. Update your business profile to generate a plan.</p>
            ) : (
              <ul className="divide-y">
                {(tasks ?? []).map((t) => (
                  <li key={t.id} className="flex gap-3 py-3">
                    <TaskCheckbox businessId={business.id} updatedAt={t.updated_at} id={t.id} done={t.status === "done"} title={t.title} />
                    <div className="min-w-0 flex-1">
                      <p className={t.status === "done" ? "text-muted-foreground line-through" : "font-medium"}>{t.title}</p>
                      {t.description && <p className="text-sm text-muted-foreground">{t.description}</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge variant={PRIORITY_BADGE[t.priority as keyof typeof PRIORITY_BADGE]}>{t.priority}</Badge>
                      {t.framework_stage && <span className="text-xs text-muted-foreground">Stage {t.framework_stage}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Readiness score</CardTitle>
              <CardDescription>Not assessed yet</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                Your 100-point readiness assessment will show what&apos;s strong, what&apos;s missing and what must be
                fixed first. Unassessed areas are shown as unknown, never as pass or fail.
              </p>
              <Button asChild variant="outline" size="sm">
                <Link href="/dashboard/assessment">
                  Learn more <ArrowRight />
                </Link>
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Quick tools</CardTitle>
            </CardHeader>
            <CardContent className="grid">
              <Button asChild variant="ghost" className="justify-between border-b border-border px-0 hover:bg-transparent hover:underline">
                <Link href="/dashboard/financial-center#break-even">Break-even calculator <ArrowRight /></Link>
              </Button>
              <Button asChild variant="ghost" className="justify-between border-b border-border px-0 hover:bg-transparent hover:underline">
                <Link href="/dashboard/financial-center#pricing">Pricing calculator <ArrowRight /></Link>
              </Button>
              <Button asChild variant="ghost" className="justify-between border-b border-border px-0 hover:bg-transparent hover:underline">
                <Link href="/dashboard/financial-center#cash-flow">Cash flow forecast <ArrowRight /></Link>
              </Button>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
            </CardHeader>
            <CardContent>
              {(activity ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {(activity ?? []).map((a) => (
                    <li key={a.id}>
                      <p>{ACTIVITY_LABEL[a.action] ?? a.action}</p>
                      <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        BUILD360 provides planning tools and general information, not legal, tax or financial advice.{" "}
        <Link href="/disclaimer" className="underline">Read the disclaimer</Link>.
      </p>
    </div>
  );
}
