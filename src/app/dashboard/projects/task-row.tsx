"use client";

import { useOptimistic, useState, useTransition } from "react";
import { updateTask } from "@/app/dashboard/workspace-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { priorities, statuses, type Task } from "@/lib/workspace/planning";

export function TaskRow({ businessId, task }: { businessId: string; task?: Task }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useOptimistic(task?.status === "done");

  function mutate(input: object, form?: HTMLFormElement, checked?: boolean) {
    setError("");
    startTransition(async () => {
      if (checked !== undefined) setDone(checked);
      const result = await updateTask(businessId, { ...input, id: task?.id, updated_at: task?.updated_at });
      if (result.error) setError(result.error);
      else {
        setEditing(false);
        form?.reset();
      }
    });
  }

  return (
    <fieldset className={task ? "min-w-0 py-5" : "min-w-0"} disabled={pending}>
      {task && !editing ? (
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 gap-3">
            <input type="checkbox" checked={done} className="mt-1 size-4 shrink-0 accent-[var(--gold)]"
              aria-label={`Mark ${task.title} as ${done ? "not done" : "done"}`}
              onChange={(event) => {
                const checked = event.target.checked;
                mutate({ action: "status", status: checked ? "done" : "todo" }, undefined, checked);
              }} />
            <div className="space-y-2 text-sm wrap-anywhere">
              <h3 className="text-base font-medium">{task.title}</h3>
              <p className="text-muted-foreground">
                {done ? "Done" : task.status === "done" ? "To do" : statuses[task.status]} · {task.priority} priority
                {task.due_date && " · Due " + task.due_date}
              </p>
              {task.description && <p className="whitespace-pre-wrap">{task.description}</p>}
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Edit</Button>
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => {
              if (confirm(`Delete “${task.title}”?`)) mutate({ action: "delete" });
            }}>Delete</Button>
          </div>
        </div>
      ) : (
        <form className="grid gap-5 text-sm sm:grid-cols-3" onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          mutate({ action: "save", fields: Object.fromEntries(new FormData(form)) }, form);
        }}>
          <label className="sm:col-span-3">Title
            <Input name="title" defaultValue={task?.title} maxLength={200} pattern=".*\S.*" required />
          </label>
          <label className="sm:col-span-3">Description
            <Textarea name="description" maxLength={10000} defaultValue={task?.description ?? ""} />
          </label>
          <label>Status
            <Select name="status" defaultValue={task?.status ?? "todo"}>
              {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </Select>
          </label>
          <label>Priority
            <Select name="priority" defaultValue={task?.priority ?? "medium"}>
              {priorities.map((p) => <option key={p} value={p}>{p}</option>)}
            </Select>
          </label>
          <label>Due date<Input type="date" name="due_date" defaultValue={task?.due_date ?? ""} /></label>
          <div className="flex gap-3 sm:col-span-3">
            <Button>{task ? "Save changes" : "Add task"}</Button>
            {task && <Button type="button" variant="ghost" onClick={() => {
              setError("");
              setEditing(false);
            }}>Cancel</Button>}
          </div>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-destructive">{error}</p>}
    </fieldset>
  );
}
