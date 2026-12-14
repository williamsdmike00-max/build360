import { WorkspaceHeader } from "@/app/dashboard/workspace-header";
import { TaskRow } from "@/app/dashboard/projects/task-row";
import { Card } from "@/components/ui/card";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { groupTasks, type Task } from "@/lib/workspace/planning";
import { areas } from "@/lib/workspace/trackers";

export const metadata = { title: "Project Management" };

export default async function ProjectsPage() {
  const user = await requireUser();
  const business = (await getPrimaryBusiness(user.id))!;
  const supabase = await createClient();
  const { data, error } = await supabase.from("tasks")
    .select("id, title, description, priority, status, due_date, updated_at")
    .eq("business_id", business.id)
    .order("due_date", { ascending: true, nullsFirst: false })
    .order("created_at")
    .returns<Task[]>();
  if (error) throw error;
  const today = new Date().toISOString().slice(0, 10);
  const groups = groupTasks(data, today);

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <WorkspaceHeader title="Project Management" guidance={areas.projects[0]} />
      <Card className="space-y-5 p-6">
        <h2 className="font-display text-2xl">Add task</h2>
        <TaskRow key={business.id} businessId={business.id} />
      </Card>
      <div className="space-y-8">
        <p className="kicker">Plan from {today}</p>
        {groups.map(({ label, tasks }) => (
            <section key={label} className="divide-y border-y">
              <h2 className="py-4 font-display text-2xl">{label} ({tasks.length})</h2>
              {!tasks.length && <p className="py-5 text-muted-foreground">No tasks scheduled for this period.</p>}
              {tasks.map((task) => <TaskRow key={task.id + task.updated_at} businessId={business.id} task={task} />)}
            </section>
        ))}
      </div>
    </div>
  );
}
