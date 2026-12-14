import { TrackerPage } from "@/app/dashboard/tracker-page";
import { modules } from "@/lib/workspace/trackers";

const moduleKey = "operations";
export const metadata = { title: modules.find(([key]) => key === moduleKey)![1] };

export default function Page() {
  return <TrackerPage module={moduleKey} />;
}
