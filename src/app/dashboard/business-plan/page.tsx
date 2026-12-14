import { PlanEditor } from "@/app/dashboard/business-plan/editor";
import { WorkspaceHeader } from "@/app/dashboard/workspace-header";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { planProfile } from "@/lib/workspace/plan-editor";
import { getRecord } from "@/lib/workspace/store";

export const metadata = { title: "Business Plan" };

export default async function BusinessPlanPage() {
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const record = await getRecord(business.id, "business-plan");
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <WorkspaceHeader title="Business Plan"
        guidance="Write one section at a time. Start with your business profile or bring in evidence from course projects." />
      <PlanEditor key={business.id} businessId={business.id} initial={record?.data ?? { plan: {} }} revision={record?.revision ?? 0} profile={planProfile(business)} />
    </div>
  );
}
