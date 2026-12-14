import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { beforeEach, expect, test, vi } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { saveAssessment, saveBusinessPlan, updateTask, updateTracker } from "@/app/dashboard/workspace-actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  requireUser: async () => ({ id: "user" }),
  getPrimaryBusiness: async (id: string) => id === "user" ? { id: "business" } : null,
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const request = vi.fn<typeof fetch>();
const id = "ba464bf0-1220-4d85-9b66-9fc7d3672149";
const draft = { evidence: {}, gates: {} };
const conflict = { error: "This changed elsewhere, reload to see the latest" };

beforeEach(() => {
  request.mockReset();
  vi.mocked(createClient).mockResolvedValue(createSupabaseClient("https://example.test", "test", {
    global: { fetch: request },
    auth: { persistSession: false, autoRefreshToken: false },
  }));
});

test("plan snapshots use server history and protect against a concurrent write", async () => {
  const plan = { "Target market": "Current edits" };
  const previous = { date: "2026-12-14T00:00:00.000Z", plan: {} };
  request.mockResolvedValueOnce(Response.json([{ revision: 2, data: { plan: {}, versions: [previous] } }]));
  request.mockResolvedValueOnce(Response.json([]));
  expect(await saveBusinessPlan({ plan, change: { action: "snapshot" } }, 2)).toEqual(conflict);
  const [url, options] = request.mock.calls[1];
  expect(Object.fromEntries(new URL(String(url)).searchParams)).toMatchObject({
    business_id: "eq.business", module: "eq.business-plan", revision: "eq.2",
  });
  expect(JSON.parse(String(options?.body))).toMatchObject({
    revision: 3, data: { plan, versions: [{ plan }, previous] },
  });
});

test("a conflicted draft cannot create a snapshot", async () => {
  request.mockResolvedValueOnce(Response.json([]));
  expect(await saveAssessment(draft, 1, true)).toEqual(conflict);
  expect(request).toHaveBeenCalledTimes(1);
});

test("a failed snapshot returns the saved draft revision for retry", async () => {
  request.mockResolvedValueOnce(Response.json([{ data: draft, revision: 2 }]));
  request.mockResolvedValueOnce(Response.json({ code: "42501" }, { status: 403 }));
  expect(await saveAssessment(draft, 1, true)).toMatchObject({ revision: 2, error: expect.stringContaining("Draft saved") });
  const [url, options] = request.mock.calls[1];
  expect(new URL(String(url)).pathname).toBe("/rest/v1/assessments");
  expect(JSON.parse(String(options?.body))).toMatchObject({
    business_id: "business", total_score: null, evidence_completeness: 0, categories: draft,
  });
});

test("rejects a concurrent first KPI insert and keeps the module scoped", async () => {
  request.mockResolvedValueOnce(Response.json([]));
  request.mockResolvedValueOnce(Response.json({ code: "23505" }, { status: 409 }));
  const item = { id, title: "Sales", done: false, due: "", actual: "0" };
  expect(await updateTracker("goals", 0, { action: "save", item })).toEqual(conflict);
  expect(JSON.parse(String(request.mock.calls[1][1]?.body))).toEqual({
    business_id: "business", module: "goals", data: { items: [item] },
  });
});

test("task deletion and status changes require both the task and business and detect missing rows", async () => {
  for (const action of ["delete", "status"]) {
    request.mockResolvedValueOnce(Response.json([]));
    expect(await updateTask({ action, id, status: "done" })).toHaveProperty("error");
    const [url, options] = request.mock.calls.at(-1)!;
    expect(options?.method).toBe(action === "delete" ? "DELETE" : "PATCH");
    expect(Object.fromEntries(new URL(String(url)).searchParams)).toMatchObject({
      id: "eq." + id, business_id: "eq.business",
    });
  }
});
