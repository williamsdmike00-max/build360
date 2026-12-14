"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";

/** Two-step delete: no browser confirm() dialog. */
export function DeleteButton({ onDelete, label = "Delete", confirmLabel = "Yes, delete" }: { onDelete: () => Promise<unknown>; label?: string; confirmLabel?: string }) {
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();
  if (!armed)
    return (
      <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setArmed(true)}>
        {label}
      </Button>
    );
  return (
    <span className="inline-flex items-center gap-2">
      <Button type="button" variant="destructive" size="sm" disabled={pending} onClick={() => start(async () => void (await onDelete()))}>
        {pending ? "Deleting…" : confirmLabel}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setArmed(false)}>
        Cancel
      </Button>
    </span>
  );
}
