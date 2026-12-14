"use client";

import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { updateTracker } from "@/app/dashboard/workspace-actions";
import type { ItemChange } from "@/lib/workspace/planning";
import type { ModuleData } from "@/lib/workspace/schemas";
import { areas, type TrackerModule, type WorkItem } from "@/lib/workspace/trackers";

type Props = {
  businessId: string;
  module: Exclude<TrackerModule, "projects">;
  data: ModuleData<"goals">;
  revision: number;
};

export function Tracker({ businessId, module, data, revision }: Props) {
  const [, templates, term] = areas[module];
  const [editing, setEditing] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const goals = module === "goals";

  function change(input: ItemChange, reset?: () => void) {
    setError("");
    startTransition(async () => {
      const result = await updateTracker(businessId, module, revision, input);
      if (result.error) setError(result.error);
      else reset?.();
    });
  }

  function editor(item?: WorkItem) {
    return (
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const fields = Object.fromEntries(new FormData(form));
          const next = {
            ...item,
            id: item?.id ?? crypto.randomUUID(),
            title: String(fields.title),
            owner: String(fields.owner),
            due: String(fields.due),
            note: String(fields.note),
            done: fields.done === "on",
            ...(goals && {
              baseline: String(fields.baseline),
              target: String(fields.target),
              actual: String(fields.actual),
            }),
          };
          change({ action: "save", item: next }, () => {
            if (item) setEditing(null);
            else {
              form.reset();
              setTitle("");
            }
          });
        }}
      >
        <div className="grid gap-5 text-sm sm:grid-cols-3">
          <label>Title
            <Input name="title" required maxLength={140} pattern=".*\S.*"
              {...(item ? { defaultValue: item.title } : { value: title, onChange: (e) => setTitle(e.target.value) })} />
          </label>
          <label>Owner<Input name="owner" maxLength={10000} defaultValue={item?.owner} /></label>
          <label>Due date<Input name="due" type="date" defaultValue={item?.due} /></label>
          {goals && (["baseline", "target", "actual"] as const).map((key) => (
            <label className="capitalize" key={key}>{key}
              <Input name={key} type="number" step="any" defaultValue={item?.[key]} />
            </label>
          ))}
          <label className="sm:col-span-3">Details, targets or source links
            <Textarea name="note" maxLength={10000} defaultValue={item?.note} />
          </label>
        </div>
        {!item && (
          <div className="flex flex-wrap gap-2">
            {templates.map((template) => (
              <Button key={template} type="button" size="sm" variant="outline"
                className="h-auto min-h-9 whitespace-normal" onClick={() => setTitle(template)}>
                <Plus aria-hidden />{template}
              </Button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input name="done" type="checkbox" className="size-4 accent-[var(--gold)]" defaultChecked={item?.done} />
            Done
          </label>
          <Button>{item ? "Save changes" : "Add item"}</Button>
          {item && <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>}
        </div>
      </form>
    );
  }

  return (
    <fieldset disabled={pending} className="min-w-0 space-y-8">
      <Card className="space-y-5 p-6">
        <h2 className="font-display text-2xl">Add {term.toLowerCase()}</h2>
        {editor()}
      </Card>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <section className="divide-y border-y">
        <h2 className="py-4 font-display text-2xl">{goals ? "Goals and KPIs" : "Items"} ({data.items.length})</h2>
        {!data.items.length && <p className="py-6 text-muted-foreground">Add your first {term.toLowerCase()} above.</p>}
        {data.items.map((item) => (
          <article key={item.id} className="py-5">
            {editing === item.id ? editor(item) : (
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 gap-3">
                  <input type="checkbox" className="mt-1 size-4 shrink-0 accent-[var(--gold)]"
                    aria-label={`Mark ${item.title} done`} checked={item.done}
                    onChange={() => change({ action: "toggle", id: item.id })} />
                  <div className="space-y-2 text-sm wrap-anywhere">
                    <h3 className="text-base font-medium">{item.title}</h3>
                    <p className="text-muted-foreground">
                      {[item.done ? "Done" : "Open", item.owner, item.due && "Due " + item.due].filter(Boolean).join(" · ")}
                    </p>
                    {goals && <p className="tabular-nums">
                      Baseline {item.baseline || "—"} · Target {item.target || "—"} · Actual {item.actual || "—"}
                    </p>}
                    {item.note && <p className="whitespace-pre-wrap">{item.note}</p>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" disabled={!!editing} onClick={() => setEditing(item.id)}>Edit</Button>
                  {item.done && <Button size="sm" variant="ghost"
                    onClick={() => change({ action: "archive", id: item.id })}>Archive</Button>}
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => {
                    if (confirm(`Delete “${item.title}”?`)) change({ action: "delete", id: item.id });
                  }}>Delete</Button>
                </div>
              </div>
            )}
          </article>
        ))}
      </section>
      {!!data.archive?.length && (
        <details>
          <summary className="cursor-pointer">Archived items ({data.archive.length})</summary>
          {data.archive.map((item) => (
            <p key={item.id} className="mt-3 wrap-anywhere">{item.title} · {item.note || "Completed"}</p>
          ))}
        </details>
      )}
    </fieldset>
  );
}
