"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { createDeal } from "@/app/dashboard/crm-actions";
import { SelectField, TextField } from "./fields";

export function DealForm({
  stages,
  contacts,
  defaultContactId,
  defaultStageId,
}: {
  stages: { id: string; name: string }[];
  contacts: { id: string; name: string }[];
  defaultContactId?: string;
  defaultStageId?: string;
}) {
  const [state, action, pending] = useActionState(createDeal, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  const fe = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="space-y-5">
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert tone="success">{state.message}</Alert>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
        <TextField id="deal-title" name="title" label="Deal name" placeholder="200 team shirts" className="lg:col-span-2" error={fe.title} />
        <TextField id="deal-value" name="value" label="Value" inputMode="decimal" placeholder="1,500" error={fe.value} />
        <SelectField id="deal-stage" name="stage_id" label="Stage" defaultValue={defaultStageId ?? stages[0]?.id} error={fe.stage_id}>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </SelectField>
        <TextField id="deal-close" name="expected_close" type="date" label="Expected close" error={fe.expected_close} />
        <SelectField id="deal-contact" name="contact_id" label="Contact" defaultValue={defaultContactId ?? ""} className="sm:col-span-2" error={fe.contact_id}>
          <option value="">No contact</option>
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add deal"}
      </Button>
    </form>
  );
}
