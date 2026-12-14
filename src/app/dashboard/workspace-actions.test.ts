import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { beforeEach, expect, test, vi } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { saveForecast, saveAssessment, saveBusinessPlan, updateTask, updateTracker } from "@/app/dashboard/workspace-actions";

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
  expect(await saveBusinessPlan("business", { plan, change: { action: "snapshot" } }, 2)).toEqual(conflict);
  const [url, options] = request.mock.calls[1];
  expect(new URL(String(url)).pathname).toBe("/rest/v1/rpc/save_workspace_record");
  expect(JSON.parse(String(options?.body))).toMatchObject({
    target_business: "business", target_module: "business-plan", expected_revision: 2,
    new_data: { plan, versions: [{ plan }, previous] },
  });
});

test("a conflicted draft cannot create a snapshot", async () => {
  request.mockResolvedValueOnce(Response.json([]));
  expect(await saveAssessment("business", draft, 1, true)).toEqual(conflict);
  expect(request).toHaveBeenCalledTimes(1);
});

test("a failed snapshot is one atomic request with no new revision", async () => {
  request.mockResolvedValueOnce(Response.json({ code: "42501" }, { status: 403 }));
  expect(await saveAssessment("business", draft, 1, true)).toEqual({ error: expect.any(String) });
  expect(request).toHaveBeenCalledTimes(1);
  const [url, options] = request.mock.calls[0];
  expect(new URL(String(url)).pathname).toBe("/rest/v1/rpc/save_assessment");
  expect(JSON.parse(String(options?.body))).toEqual({
    target_business: "business", expected_revision: 1, take_snapshot: true,
    draft: { total_score: null, evidence_completeness: 0, categories: draft, blocking_gates: [] },
  });
});

test("rejects a concurrent first KPI insert and keeps the module scoped", async () => {
  request.mockResolvedValueOnce(Response.json([]));
  request.mockResolvedValueOnce(Response.json([]));
  const item = { id, title: "Sales", done: false, due: "", actual: "0" };
  expect(await updateTracker("business", "goals", 0, { action: "save", item })).toEqual(conflict);
  expect(JSON.parse(String(request.mock.calls[1][1]?.body))).toEqual({
    target_business: "business", target_module: "goals", expected_revision: 0, new_data: { items: [item] },
  });
});

const fields = { title: "Call", description: "", status: "todo", priority: "medium", due_date: "" };

test("all workspace actions reject a stale business before database access", async () => {
  const changed = { error: "Your business changed, reload the page" };
  expect(await saveForecast("old", {}, 0)).toEqual(changed);
  expect(await saveAssessment("old", draft, 0, true)).toEqual(changed);
  expect(await saveBusinessPlan("old", { plan: {}, change: { action: "save" } }, 0)).toEqual(changed);
  expect(await updateTracker("old", "goals", 1, { action: "delete", id })).toEqual(changed);
  expect(await updateTask("old", { action: "save", fields })).toEqual(changed);
  expect(request).not.toHaveBeenCalled();
});

test.each(["save", "delete", "status"])("task %s requires the loaded timestamp and detects conflicts", async (action) => {
  const updated_at = "2026-12-14T00:00:00.123456+00:00";
  const input = { action, id, status: "done", fields };
  expect(await updateTask("business", input)).toHaveProperty("error");
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValueOnce(Response.json([]));
  expect(await updateTask("business", { ...input, updated_at })).toEqual(conflict);
  const [url, options] = request.mock.calls[0];
  expect(options?.method).toBe(action === "delete" ? "DELETE" : "PATCH");
  expect(Object.fromEntries(new URL(String(url)).searchParams)).toMatchObject({
    id: "eq." + id, business_id: "eq.business", updated_at: "eq." + updated_at,
  });
});

test("new tasks need no prior timestamp", async () => {
  request.mockResolvedValueOnce(new Response(null, { status: 201 }));
  expect(await updateTask("business", { action: "save", fields })).toEqual({});
  expect(request.mock.calls[0][1]?.method).toBe("POST");
});

test.each(["apply", "restore"])("%s preserves the stored plan and empty or partial submissions", async (action) => {
  const stored = { "Target market": "Stored", "Sales strategy": "Keep this" };
  const reviewed = { "Target market": "Replacement" };
  const previous = { date: "2026-12-14T00:00:00.000Z", plan: reviewed };
  for (const plan of [{}, { "Target market": "Unsaved" }]) {
    request.mockResolvedValueOnce(Response.json([{ revision: 2, data: { plan: stored, versions: [previous] } }]));
    request.mockResolvedValueOnce(Response.json([{ revision: 3 }]));
    const change = action === "apply" ? { action, reviewed } : { action, index: 0 };
    const result = await saveBusinessPlan("business", { plan, change }, 2);
    expect(result).toMatchObject({ revision: 3, data: { plan: reviewed } });
    const payload = JSON.parse(String(request.mock.calls.at(-1)![1]?.body));
    expect(payload.new_data.versions).toEqual([
      { date: expect.any(String), plan: stored }, { date: expect.any(String), plan }, previous,
    ]);
  }
});
