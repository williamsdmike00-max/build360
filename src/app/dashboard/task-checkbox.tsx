"use client";

import { useOptimistic, useTransition } from "react";
import { setTaskDone } from "./actions";

export function TaskCheckbox({ id, done, title }: { id: string; done: boolean; title: string }) {
  const [optimisticDone, setOptimistic] = useOptimistic(done);
  const [, startTransition] = useTransition();
  return (
    <input
      type="checkbox"
      className="mt-1 size-4 shrink-0 accent-[var(--gold)]"
      aria-label={`Mark "${title}" as ${optimisticDone ? "not done" : "done"}`}
      checked={optimisticDone}
      onChange={(e) => {
        const next = e.target.checked;
        startTransition(async () => {
          setOptimistic(next);
          await setTaskDone(id, next);
        });
      }}
    />
  );
}
