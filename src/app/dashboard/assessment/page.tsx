import { AssessmentEditor } from "@/app/dashboard/assessment/editor";
import { WorkspaceHeader } from "@/app/dashboard/workspace-header";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { assess, gates, rubric } from "@/lib/workspace/assessment";
import { schemas } from "@/lib/workspace/schemas";
import { getRecord } from "@/lib/workspace/store";

export const metadata = { title: "Business Assessment" };

export default async function AssessmentPage() {
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const supabase = await createClient();
  const [record, { data: history, error }] = await Promise.all([
    getRecord(business.id, "assessment"),
    supabase.from("assessments")
      .select("id, created_at, total_score, evidence_completeness, categories")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  if (error) throw error;

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <WorkspaceHeader title="Business Assessment"
        guidance="Score each category using supporting evidence. This rubric measures readiness and cannot predict success." />
      <AssessmentEditor key={business.id} businessId={business.id} initial={record?.data ?? { evidence: {}, gates: {} }} revision={record?.revision ?? 0} />
      <section className="divide-y border-y">
        <h2 className="py-4 font-display text-2xl">Assessment history</h2>
        {!history.length && <p className="py-5 text-muted-foreground">Save a snapshot to keep a dated assessment here.</p>}
        {history.map((row) => {
          const snapshot = schemas.assessment.safeParse(row.categories).data;
          return (
            <details className="py-4" key={row.id}>
              <summary className="cursor-pointer">
                <time dateTime={row.created_at}>
                  {new Date(row.created_at).toLocaleString("en-US", { timeZone: "UTC" })} UTC
                </time>
                {" · "}{row.total_score == null ? "Unknown" : row.total_score + "/100"}
                {" · "}{row.evidence_completeness ?? "—"}% assessed
              </summary>
              {snapshot ? (
                <div className="mt-4 space-y-3 text-sm wrap-anywhere">
                  {gates.map((gate) => <p key={gate}>{gate} · {snapshot.gates[gate] || "Not set"}</p>)}
                  {rubric.map(([name, max]) => {
                    const entry = snapshot.evidence[name];
                    return (
                      <div key={name} className="border-t pt-3">
                        <h3 className="font-semibold">{name} · {entry && assess({ [name]: entry }, {}).available > 0
                          ? `${entry.points}/${max}` : "Unknown"}</h3>
                        {entry && (
                          <div className="whitespace-pre-wrap">
                            <p>Confidence · {entry.confidence || "Unknown"}</p>
                            <p>Evidence · {entry.evidence || "—"}</p>
                            <p>Missing information · {entry.missing || "—"}</p>
                            <p>Weakness · {entry.weakness || "—"}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : <p className="mt-3 text-muted-foreground">Detailed evidence is unavailable for this snapshot.</p>}
            </details>
          );
        })}
      </section>
    </div>
  );
}
