import { expect, test } from "vitest";
import { emptyEvidence, gates, rubric } from "@/lib/workspace/assessment";
import { changeItems, groupTasks, snapshotFields, taskSchema } from "@/lib/workspace/planning";

test("groups calendar dates inclusively through each cutoff across leap day", () => {
  const dates = ["2024-01-30", "2024-01-31", "2024-03-01", "2024-03-02", "2024-03-31",
    "2024-04-01", "2024-04-30", "2024-05-01", null];
  const groups = groupTasks(dates.map((due_date) => ({ due_date })), "2024-01-31");
  expect(groups.map((group) => group.tasks.length)).toEqual([1, 2, 2, 2, 1, 1]);
  expect(groups.flatMap((group) => group.tasks.map((task) => task.due_date))).toEqual(dates);
});

test("keeps all three planning windows visible with no tasks", () => {
  expect(groupTasks([], "2026-12-14").map((group) => group.label)).toEqual([
    "Next 30 days", "Days 31–60", "Days 61–90",
  ]);
});

test("validates task fields and clears an optional due date", () => {
  const task = { title: " Test ", description: "", priority: "low", status: "skipped", due_date: "" };
  expect(taskSchema.parse(task)).toMatchObject({ title: "Test", due_date: null });
  for (const patch of [{ due_date: "2025-02-29" }, { title: " " }, { status: "invalid" }]) {
    expect(taskSchema.safeParse({ ...task, ...patch }).success).toBe(false);
  }
});

test("snapshots preserve all decisions and compute totals from evidence", () => {
  const draft = {
    evidence: { [rubric[0][0]]: { ...emptyEvidence, points: "10", evidence: "Interviews" } },
    gates: { [gates[0]]: "blocked", [gates[1]]: "clear" } as const,
  };
  expect(snapshotFields(draft)).toEqual({
    total_score: 50, evidence_completeness: 20, categories: draft, blocking_gates: [gates[0]],
  });
  expect(snapshotFields({ evidence: {}, gates: {} }).total_score).toBeNull();
});

test("edits retain KPI fields and only completed items can be archived", () => {
  const item = { id: "a", title: "Sales", done: false, due: "", actual: "0" };
  const added = changeItems({ items: [] }, { action: "save", item });
  const edited = changeItems(added, { action: "save", item: { ...item, actual: "5" } });
  expect(changeItems(edited, { action: "archive", id: "a" })).toEqual(edited);
  const done = changeItems(edited, { action: "toggle", id: "a" });
  const archived = changeItems(done, { action: "archive", id: "a" });
  expect(archived).toEqual({ items: [], archive: [{ ...item, actual: "5", done: true }] });
  expect(changeItems(added, { action: "delete", id: "a" }).items).toEqual([]);
});
