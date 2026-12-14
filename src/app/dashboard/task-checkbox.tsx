"use client";

import { useOptimistic, useState, useTransition } from "react";
import { updateTask } from "./workspace-actions";

type Props = { businessId: string; updatedAt: string; id: string; done: boolean; title: string };

export function TaskCheckbox({ businessId, updatedAt, id, done, title }: Props) {
  const [optimisticDone, setOptimistic] = useOptimistic(done);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <input
        type="checkbox"
        className="mt-1 size-4 shrink-0 accent-[var(--gold)]"
        aria-label={`Mark "${title}" as ${optimisticDone ? "not done" : "done"}`}
        checked={optimisticDone}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          setError("");
          startTransition(async () => {
            setOptimistic(next);
            const result = await updateTask(businessId, {
              action: "status", id, updated_at: updatedAt, status: next ? "done" : "todo",
            });
            if (result.error) setError(result.error);
          });
        }}
      />
      {error && <span role="alert" className="text-sm text-destructive">{error}</span>}
    </>
  );
}
