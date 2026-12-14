import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { getRecord } from "@/lib/workspace/store";
import { areas, modules, type TrackerModule } from "@/lib/workspace/trackers";
import { Tracker } from "@/app/dashboard/tracker";
import { WorkspaceHeader } from "@/app/dashboard/workspace-header";

export async function TrackerPage({ module }: { module: Exclude<TrackerModule, "projects"> }) {
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const record = await getRecord(business.id, module);
  const [, title] = modules.find(([key]) => key === module)!;

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <WorkspaceHeader title={title} guidance={areas[module][0]} />
      <Tracker key={business.id} businessId={business.id} module={module} data={record?.data ?? { items: [] }} revision={record?.revision ?? 0} />
    </div>
  );
}
