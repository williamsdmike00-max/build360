import { z } from "zod";
import { forecastSchema } from "./forecast-editor";
import type { TrackerModule } from "@/lib/workspace/trackers";

const key = z.string().max(100);
const text = z.string().max(10000);
const fields = z.record(key, text);

const assessment = z.strictObject({
  evidence: z.record(key, z.strictObject({
    points: z.string().max(4),
    evidence: text,
    missing: text,
    confidence: text,
    weakness: text,
  })),
  gates: z.record(key, z.enum(["", "clear", "blocked"])),
});

const courseNote = z.strictObject({
  project: z.string().min(1).max(180),
  source: z.string().max(300),
  section: key,
  kind: z.enum(["Project finding", "Planning assumption", "Instructor feedback"]),
  finding: z.string().min(1).max(2000),
  decision: z.string().min(1).max(2000),
});

const plan = z.strictObject({
  plan: fields,
  courseNotes: z.record(z.uuid(), courseNote).optional(),
  versions: z.array(z.strictObject({ date: z.iso.datetime(), plan: fields })).max(100).optional(),
});

const items = z.array(z.strictObject({
  id: z.uuid(),
  title: z.string().min(1).max(140),
  done: z.boolean(),
  due: z.string().max(10),
  note: text.optional(),
  owner: text.optional(),
  baseline: text.optional(),
  target: text.optional(),
  actual: text.optional(),
})).max(5000);

const tracker = z.strictObject({ items, archive: items.optional() });
const trackers = {
  "market-research": tracker,
  marketing: tracker,
  operations: tracker,
  // Only project planning notes belong here. Task rows live in public.tasks.
  projects: z.strictObject({ notes: fields }),
  risk: tracker,
  leadership: tracker,
  technology: tracker,
  quality: tracker,
  documents: tracker,
  goals: tracker,
} satisfies Record<TrackerModule, z.ZodType>;

export const schemas = {
  forecast: forecastSchema,
  assessment,
  "business-plan": plan,
  "financial-center": z.strictObject({
    finance: fields,
    forecast: z.record(key, fields),
  }),
  ...trackers,
};

export type WorkspaceModule = keyof typeof schemas;
export type ModuleData<M extends WorkspaceModule> = z.infer<(typeof schemas)[M]>;
