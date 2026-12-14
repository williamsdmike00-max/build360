"use client";

import { useState, useTransition } from "react";
import { saveAssessment } from "@/app/dashboard/workspace-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { assess, emptyEvidence, gates, rubric, type Evidence, type Gate } from "@/lib/workspace/assessment";
import type { ModuleData } from "@/lib/workspace/schemas";

type Props = { businessId: string; initial: ModuleData<"assessment">; revision: number };

export function AssessmentEditor({ businessId, initial, revision }: Props) {
  const [draft, setDraft] = useState(initial);
  const [version, setVersion] = useState(revision);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const current = assess(draft.evidence, draft.gates);

  function save(snapshot: boolean) {
    startTransition(async () => {
      const result = await saveAssessment(businessId, draft, version, snapshot);
      if (result.revision !== undefined) setVersion(result.revision);
      setMessage(result.error ?? (snapshot ? "Snapshot saved." : "Draft saved."));
    });
  }

  return (
    <fieldset className="min-w-0 space-y-8" disabled={pending} onChange={() => setMessage("Unsaved changes")}>
      <Card className="grid gap-6 p-6 sm:grid-cols-2">
        <div aria-live="polite">
          <p className="kicker">Readiness score</p>
          <p className="display my-3 text-5xl">{current.score === null ? "Unknown" : current.score + "/100"}</p>
          <p className="text-sm text-muted-foreground">{current.result}
            {current.score !== null && current.available < 100 && " · Based on assessed categories"}
          </p>
        </div>
        <div className="space-y-3">
          <p className="kicker">Evidence completeness</p>
          <progress className="w-full accent-[var(--gold)]" aria-label="Evidence completeness"
            value={current.available} max={100} />
          <p className="text-sm text-muted-foreground">{current.available}% of weighted categories assessed</p>
          <p className="font-medium">{current.recommendation}</p>
        </div>
      </Card>
      <section className="space-y-4">
        <h2 className="font-display text-2xl">Decision gates</h2>
        <p className="text-sm text-muted-foreground">Review evidence before marking a gate clear. A blocked gate overrides the score.</p>
        <div className="grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {gates.map((gate) => (
            <label key={gate}>{gate}
              <Select value={draft.gates[gate] ?? ""} onChange={(event) =>
                setDraft({ ...draft, gates: { ...draft.gates, [gate]: event.target.value as Gate } })}>
                <option value="">Not set</option>
                <option value="clear">Clear</option>
                <option value="blocked">Blocked</option>
              </Select>
            </label>
          ))}
        </div>
      </section>
      <section className="divide-y border-b">
        <div className="pb-4">
          <h2 className="font-display text-2xl">Readiness evidence</h2>
          <p className="mt-2 text-sm text-muted-foreground">A category stays unknown until you enter both points and evidence.</p>
        </div>
        {rubric.map(([name, max, suggestion]) => {
          const entry = draft.evidence[name] ?? emptyEvidence;
          function update(field: keyof Evidence, value: string) {
            setDraft({ ...draft, evidence: { ...draft.evidence, [name]: { ...entry, [field]: value } } });
          }
          return (
            <details key={name} className="py-4">
              <summary className="cursor-pointer font-medium">
                {name}
                <span className="ml-3 text-sm font-normal text-muted-foreground tabular-nums">
                  {assess({ [name]: entry }, {}).available > 0 ? `${entry.points} / ${max}` : `Unknown · ${max} points`}
                </span>
              </summary>
              <p className="my-4 text-sm text-muted-foreground">{suggestion}</p>
              <div className="grid gap-5 text-sm sm:grid-cols-2">
                <label>Points (0–{max})
                  <Input type="number" min={0} max={max} step={1} value={entry.points} onChange={(event) => {
                    const value = event.target.value;
                    if (value === "" || event.target.validity.valid) update("points", value ? String(Number(value)) : "");
                  }} />
                </label>
                <label>Confidence
                  <Select value={entry.confidence} onChange={(event) => update("confidence", event.target.value)}>
                    <option value="">Unknown</option>
                    <option>Low</option>
                    <option>Medium</option>
                    <option>High</option>
                  </Select>
                </label>
                {([["evidence", "Supporting evidence"], ["missing", "Missing information"], ["weakness", "Weakness"]] as const)
                  .map(([key, label]) => (
                    <label key={key} className={key === "evidence" ? "sm:col-span-2" : ""}>{label}
                      <Textarea maxLength={2000} value={entry[key]} onChange={(event) => update(key, event.target.value)} />
                    </label>
                  ))}
              </div>
            </details>
          );
        })}
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={() => save(false)}>Save draft</Button>
        <Button onClick={() => save(true)}>Save snapshot</Button>
        <p role="status" className="text-sm">{pending ? "Saving…" : message}</p>
      </div>
    </fieldset>
  );
}
