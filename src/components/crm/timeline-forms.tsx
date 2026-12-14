"use client";

import { useActionState, useEffect, useOptimistic, useRef, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ACTIVITY_TYPES } from "@/lib/crm/schemas";
import { addActivity, addFollowUp, setFollowUpDone, type FormState } from "@/app/dashboard/crm-actions";
import { FieldError, SelectField, TextAreaField, TextField } from "./fields";

function useResetOnSuccess(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

export function ActivityForm({ contactId }: { contactId: string }) {
  const [state, action, pending] = useActionState(addActivity, {});
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <input type="hidden" name="contact_id" value={contactId} />
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <SelectField id="act-type" name="type" label="Type" defaultValue="note">
          {ACTIVITY_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </SelectField>
        <TextAreaField id="act-body" name="body" label="What happened?" rows={2} placeholder="Called about the 200-shirt order. Wants a quote by Friday." error={state.fieldErrors?.body} />
      </div>
      {state.error && !state.fieldErrors && <FieldError id="act" message={state.error} />}
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Add to timeline"}
      </Button>
    </form>
  );
}

export function FollowUpForm({ contactId }: { contactId: string }) {
  const [state, action, pending] = useActionState(addFollowUp, {});
  const ref = useResetOnSuccess(state);
  return (
    <form ref={ref} action={action} className="grid gap-4 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
      <input type="hidden" name="contact_id" value={contactId} />
      <TextField id="fu-title" name="title" label="Follow-up" placeholder="Send the quote" error={state.fieldErrors?.title} />
      <TextField id="fu-due" name="due_date" type="date" label="Due" error={state.fieldErrors?.due_date} />
      <Button type="submit" size="sm" variant="outline" disabled={pending}>
        {pending ? "Adding…" : "Add"}
      </Button>
    </form>
  );
}

export function FollowUpCheckbox({ id, done, title }: { id: string; done: boolean; title: string }) {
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
          await setFollowUpDone(id, next);
        });
      }}
    />
  );
}
