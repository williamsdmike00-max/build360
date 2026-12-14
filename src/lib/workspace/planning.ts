import { z } from "zod";
import { assess, gates } from "@/lib/workspace/assessment";
import type { ModuleData } from "@/lib/workspace/schemas";
import type { WorkItem } from "@/lib/workspace/trackers";

export const statuses = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
  skipped: "Skipped",
};
export const priorities = ["high", "medium", "low"] as const;
export const taskStatus = z.enum(["todo", "in_progress", "done", "skipped"]);
export const taskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(10000),
  priority: z.enum(priorities),
  status: taskStatus,
  due_date: z.union([z.iso.date(), z.literal("")]).transform((date) => date || null),
});
export type Task = Omit<z.infer<typeof taskSchema>, "description"> & { id: string; updated_at: string; description: string | null };

export function groupTasks<T extends { due_date: string | null }>(tasks: T[], today: string) {
  const labels = ["Past due dates", "Next 30 days", "Days 31–60", "Days 61–90", "After 90 days", "No due date"];
  const groups = labels.map((label) => ({ label, tasks: [] as T[] }));
  for (const task of tasks) {
    const days = task.due_date ? (Date.parse(task.due_date) - Date.parse(today)) / 86400000 : null;
    const index = days === null ? 5
      : days < 0 ? 0
      : days <= 30 ? 1
      : days <= 60 ? 2
      : days <= 90 ? 3
      : 4;
    groups[index].tasks.push(task);
  }
  return groups.filter((group, index) => group.tasks.length || (index >= 1 && index <= 3));
}

export function snapshotFields(draft: ModuleData<"assessment">) {
  const { score, available } = assess(draft.evidence, draft.gates);
  return {
    total_score: score,
    evidence_completeness: available,
    categories: draft,
    blocking_gates: gates.filter((gate) => draft.gates[gate] === "blocked"),
  };
}

export type ItemChange =
  | { action: "save"; item: WorkItem }
  | { action: "delete" | "archive" | "toggle"; id: string };

export function changeItems(data: ModuleData<"goals">, change: ItemChange) {
  const { items } = data;
  if (change.action === "save") {
    const { item } = change;
    const exists = items.some((row) => row.id === item.id);
    return {
      ...data,
      items: exists ? items.map((row) => row.id === item.id ? item : row) : [...items, item],
    };
  }
  const item = items.find((row) => row.id === change.id);
  if (!item) return data;
  if (change.action === "toggle") {
    return { ...data, items: items.map((row) => row === item ? { ...row, done: !row.done } : row) };
  }
  const remaining = items.filter((row) => row !== item);
  if (change.action === "archive") {
    if (!item.done) return data;
    return { items: remaining, archive: [...(data.archive ?? []), item] };
  }
  return { ...data, items: remaining };
}
