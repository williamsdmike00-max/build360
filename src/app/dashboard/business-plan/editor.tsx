"use client";

import { useState, useTransition } from "react";
import { Download, Printer } from "lucide-react";
import { CourseProjects } from "@/app/dashboard/business-plan/course-projects";
import { saveBusinessPlan } from "@/app/dashboard/workspace-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { buildCoursePlan, planPrompts, sections } from "@/lib/workspace/plan";
import { courseProfile, sectionOutline, type PlanChange, type PlanData, type PlanProfile, type PlanText } from "@/lib/workspace/plan-editor";
import { wordDocument } from "@/lib/workspace/plan-word";

type Props = { businessId: string; initial: PlanData; revision: number; profile: PlanProfile };

function Preview({ plan }: { plan: PlanText }) {
  return (
    <div className="divide-y border-y">
      {sections.map((title) => (
        <details className="py-3" key={title}>
          <summary className="cursor-pointer">{title}
            {plan[title]?.startsWith("Evidence still needed.") && <span className="kicker ml-3">Needs evidence</span>}
          </summary>
          <p className="mt-3 wrap-anywhere whitespace-pre-wrap">{plan[title] || "Empty"}</p>
        </details>
      ))}
    </div>
  );
}

export function PlanEditor({ businessId, initial, revision, profile }: Props) {
  const [saved, setSaved] = useState(initial);
  const [plan, setPlan] = useState(initial.plan);
  const [version, setVersion] = useState(revision);
  const [active, setActive] = useState(0);
  const [history, setHistory] = useState("");
  const [preview, setPreview] = useState<PlanText | null>(null);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const section = sections[active];
  const text = plan[section] ?? "";
  const dirty = saved.plan !== plan;
  const versions = saved.versions ?? [];
  const selected = history === "" ? null : versions[Number(history)];
  const empty = sections.filter((name) => !plan[name]?.trim()).length;

  function edit(value: string) {
    setPlan({ ...plan, [section]: value });
    setMessage("");
    setPreview(null);
  }

  function save(change: PlanChange, success: string, onSaved?: () => void) {
    startTransition(async () => {
      try {
        const result = await saveBusinessPlan(businessId, { plan, change }, version);
        if ("error" in result) return setMessage(result.error);
        setSaved(result.data);
        setPlan(result.data.plan);
        setVersion(result.revision);
        setPreview(null);
        setHistory("");
        setMessage(success);
        onSaved?.();
      } catch {
        setMessage("Could not confirm the save. Check your connection and try again.");
      }
    });
  }

  function review() {
    try {
      setPreview(buildCoursePlan({ plan, courseNotes: saved.courseNotes, profile: courseProfile(profile) }));
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not build the draft.");
    }
  }

  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(wordDocument(profile.name, plan));
    link.download = "BUILD360-business-plan.docx";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <fieldset disabled={pending} className="min-w-0 space-y-8">
      <div className="sticky top-20 z-10 space-y-2 border-y border-rule bg-background py-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => save({ action: "save" }, "Plan saved.")}>Save plan</Button>
          <Button size="sm" variant="outline" onClick={() => save({ action: "snapshot" }, "Version saved.")}>Save version</Button>
          <Button size="sm" variant="ghost" onClick={download}><Download /> Download Word</Button>
          <Button size="sm" variant="ghost" disabled={dirty}
            onClick={() => window.open("/dashboard/business-plan/print", "_blank", "noopener")}>
            <Printer /> Print / PDF
          </Button>
        </div>
        <p role="status" className="text-sm">
          {pending ? "Saving…" : message || (dirty ? "Unsaved edits. Save your plan before printing." : empty + " of 20 sections empty")}
        </p>
      </div>

      <Card className="space-y-5 p-5 sm:p-7">
        <label className="block text-sm">Section · {empty} empty
          <Select value={active} onChange={(e) => setActive(Number(e.target.value))}>
            {sections.map((title, index) => (
              <option value={index} key={title}>
                {index + 1}. {title}{!plan[title]?.trim() ? " — Empty" : plan[title].startsWith("Evidence still needed.") ? " — Needs evidence" : ""}
              </option>
            ))}
          </Select>
        </label>
        <div className="space-y-2">
          <label htmlFor="section-text" className="font-display text-2xl">{section}</label>
          <p id="guidance" className="text-muted-foreground">{planPrompts[active]}</p>
          <Textarea id="section-text" aria-describedby="guidance" rows={12} maxLength={10000}
            value={text} onChange={(e) => edit(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" size="sm" onClick={() => {
            const outline = [text.trim() ? text : "", sectionOutline(profile, active)].filter(Boolean).join("\n\n");
            if (outline.length > 10000) return setMessage("Shorten this section before adding the outline.");
            edit(outline);
          }}>{text.trim() ? "Append draft outline" : "Draft outline"}</Button>
          <span className="num text-xs">{text.length} / 10,000</span>
        </div>
      </Card>

      <CourseProjects notes={saved.courseNotes ?? {}} save={save} review={review} />
      {preview && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl">Merged draft</h2>
          <p>Review the sections below. Applying saves a version of your current text first.</p>
          <Preview plan={preview} />
          <Button onClick={() => save({ action: "apply", reviewed: preview }, "Draft applied. Previous text saved in history.")}>Apply reviewed draft</Button>
          <Button variant="ghost" onClick={() => setPreview(null)}>Cancel</Button>
        </section>
      )}

      <section className="space-y-4 border-t border-rule pt-6">
        <h2 className="font-display text-2xl">Version history</h2>
        <p className="text-sm text-muted-foreground">Keep up to 100 versions. When storage fills, the oldest copies expire first. Restoring saves your current text and keeps your course takeaways.</p>
        <label className="block text-sm">Saved versions ({versions.length})
          <Select value={history} onChange={(e) => setHistory(e.target.value)}>
            <option value="">Choose a version to preview</option>
            {versions.map(({ date }, index) => (
              <option value={index} key={index}>{index + 1}. {new Date(date).toLocaleString("en-US", { timeZone: "UTC" })} UTC</option>
            ))}
          </Select>
        </label>
        {selected && (
          <>
            <Preview plan={selected.plan} />
            <Button onClick={() => save({ action: "restore", index: Number(history) }, "Version restored. Previous text saved in history.")}>Restore this version</Button>
          </>
        )}
      </section>
    </fieldset>
  );
}
