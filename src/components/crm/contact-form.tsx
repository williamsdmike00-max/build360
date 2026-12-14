"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { CONTACT_STATUSES } from "@/lib/crm/schemas";
import type { FormState } from "@/app/dashboard/crm-actions";
import { SelectField, TextField } from "./fields";

export interface ContactDefaults {
  first_name?: string | null;
  last_name?: string | null;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
  source?: string | null;
  status?: string | null;
  tags?: string[] | null;
}

export function ContactForm({
  action,
  defaults = {},
  submitLabel,
  idPrefix,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  defaults?: ContactDefaults;
  submitLabel: string;
  idPrefix: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const fe = state.fieldErrors ?? {};
  const id = (k: string) => `${idPrefix}-${k}`;
  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error && <Alert tone="error">{state.error}</Alert>}
      {state.ok && state.message && <Alert tone="success">{state.message}</Alert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField id={id("first")} name="first_name" label="First name" defaultValue={defaults.first_name ?? ""} error={fe.first_name} autoComplete="off" />
        <TextField id={id("last")} name="last_name" label="Last name" defaultValue={defaults.last_name ?? ""} error={fe.last_name} autoComplete="off" />
        <TextField id={id("email")} name="email" type="email" label="Email" defaultValue={defaults.email ?? ""} error={fe.email} autoComplete="off" />
        <TextField id={id("phone")} name="phone" type="tel" label="Phone" defaultValue={defaults.phone ?? ""} error={fe.phone} autoComplete="off" />
        <TextField id={id("company")} name="company" label="Company" defaultValue={defaults.company ?? ""} error={fe.company} />
        <TextField id={id("source")} name="source" label="Lead source" placeholder="Referral, Instagram, walk-in…" defaultValue={defaults.source ?? ""} error={fe.source} />
        <SelectField id={id("status")} name="status" label="Status" defaultValue={defaults.status ?? "lead"} error={fe.status}>
          {CONTACT_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </SelectField>
        <TextField id={id("tags")} name="tags" label="Tags (comma separated)" placeholder="vip, wholesale" defaultValue={(defaults.tags ?? []).join(", ")} error={fe.tags} />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
