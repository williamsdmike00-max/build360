import Link from "next/link";
import { PrintButton } from "@/app/dashboard/business-plan/print/print-button";
import { Button } from "@/components/ui/button";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { sections } from "@/lib/workspace/plan";
import { getRecord } from "@/lib/workspace/store";

export const metadata = { title: "Print Business Plan" };

export default async function PrintPlanPage() {
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const record = await getRecord(business.id, "business-plan");
  const plan = record?.data.plan ?? {};
  return (
    <article className="print-plan mx-auto max-w-3xl space-y-7 wrap-anywhere print:max-w-none print:text-black">
      <div className="flex flex-wrap gap-2 print:hidden">
        <PrintButton />
        <Button asChild variant="outline"><Link href="/dashboard/business-plan">Back to plan</Link></Button>
      </div>
      <h1 className="display border-b border-rule pb-5 text-4xl print:break-after-avoid">{business.name} · Business plan</h1>
      {sections.map((section) => (
        <section key={section}>
          <h2 className="mb-2 font-display text-2xl print:break-after-avoid">{section}</h2>
          <p className="whitespace-pre-wrap">{plan[section]?.trim() ? plan[section] : "Awaiting content"}</p>
        </section>
      ))}
    </article>
  );
}
