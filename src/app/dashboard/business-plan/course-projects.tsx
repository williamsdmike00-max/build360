import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { sections } from "@/lib/workspace/plan";
import type { PlanChange, Takeaway } from "@/lib/workspace/plan-editor";

type Props = {
  notes: Record<string, Takeaway>;
  save: (change: PlanChange, success: string, onSaved?: () => void) => void;
  review: () => void;
};

export function CourseProjects({ notes, save, review }: Props) {
  const [id, setId] = useState("");
  const [reset, setReset] = useState(0);
  const note = notes[id];

  function clear() {
    setId("");
    setReset(reset + 1);
  }

  return (
    <details className="group border-t border-rule pt-5">
      <summary className="cursor-pointer font-display text-2xl">Course projects ({Object.keys(notes).length})</summary>
      <p className="my-4 text-muted-foreground">Save each takeaway with your current plan edits. Preview combines saved takeaways with your draft and adds references.</p>
      <form key={id + reset} className="grid gap-5 text-sm sm:grid-cols-2" onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const field = (key: string) => String(data.get(key) ?? "");
        save({ action: "note", id: id || crypto.randomUUID(), note: {
          project: field("project"), source: field("source"), section: field("section"),
          kind: field("kind") as Takeaway["kind"], finding: field("finding"), decision: field("decision"),
        } }, "Takeaway and plan saved.", clear);
      }}>
        <label>Project title<Input name="project" required maxLength={180} defaultValue={note?.project} /></label>
        <label>Source or page (optional)<Input name="source" maxLength={300} defaultValue={note?.source} /></label>
        <label>Evidence type
          <Select name="kind" defaultValue={note?.kind}>
            <option>Project finding</option>
            <option>Planning assumption</option>
            <option>Instructor feedback</option>
          </Select>
        </label>
        <label>Destination section
          <Select name="section" defaultValue={note?.section ?? "Target market"}>
            {sections.slice(0, -1).map((title) => <option key={title}>{title}</option>)}
          </Select>
        </label>
        <label>Finding<Textarea className="mt-2" name="finding" required maxLength={2000} defaultValue={note?.finding} /></label>
        <label>Business decision<Textarea className="mt-2" name="decision" required maxLength={2000} defaultValue={note?.decision} /></label>
        <div>
          <Button>{id ? "Update takeaway" : "Save takeaway"}</Button>
          {id && <Button type="button" variant="ghost" onClick={clear}>Cancel</Button>}
        </div>
      </form>
      <ul className="my-5 divide-y border-y">
        {Object.entries(notes).map(([key, item]) => (
          <li key={key} className="space-y-2 py-4 wrap-anywhere">
            <p className="font-medium">{item.project} · {item.section}</p>
            <p className="text-sm text-muted-foreground">{item.kind} · {item.source || "Source missing"}</p>
            <p>{item.finding}</p>
            <p>{item.decision}</p>
            <Button variant="outline" size="sm" onClick={() => setId(key)}>Edit</Button>
            <Button variant="ghost" size="sm" onClick={() => {
              if (window.confirm("Remove this takeaway? Text already applied stays in the plan."))
                save({ action: "remove", id: key }, "Takeaway removed and plan saved.", id === key ? clear : undefined);
            }}>Remove</Button>
          </li>
        ))}
      </ul>
      <Button variant="outline" disabled={!Object.keys(notes).length} onClick={review}>Preview merged draft</Button>
    </details>
  );
}
