import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { beforeEach, expect, test, vi } from "vitest";
import { createClient } from "@/lib/supabase/server";
import { getRecord, saveRecord } from "@/lib/workspace/store";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const request = vi.fn<typeof fetch>();
const business = "ba464bf0-1220-4d85-9b66-9fc7d3672149";
const data = { evidence: {}, gates: {} };
const row = { data, revision: 1, updated_by: null, updated_at: "2026-12-14T00:00:00Z" };

beforeEach(() => {
  request.mockReset();
  vi.mocked(createClient).mockResolvedValue(createSupabaseClient("https://example.test", "test", {
    global: { fetch: request },
    auth: { persistSession: false, autoRefreshToken: false },
  }));
});

test("reads only the requested business and module and validates stored data", async () => {
  request.mockResolvedValueOnce(Response.json([row]));
  expect(await getRecord(business, "assessment")).toEqual(row);
  const url = new URL(String(request.mock.calls[0][0]));
  expect(url.pathname).toBe("/rest/v1/workspace_records");
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    business_id: "eq." + business, module: "eq.assessment",
  });
  request.mockResolvedValueOnce(Response.json([]));
  expect(await getRecord(business, "assessment")).toBeNull();
  request.mockResolvedValueOnce(Response.json([{ ...row, data: {} }]));
  await expect(getRecord(business, "assessment")).rejects.toThrow();
});

test("saves assessment drafts without a snapshot and reports a concurrent insert", async () => {
  request.mockResolvedValueOnce(Response.json([{ revision: 1 }]));
  expect(await saveRecord(business, "assessment", data, 0)).toEqual({ ok: true, record: { data, revision: 1 } });
  const [url, options] = request.mock.calls[0];
  expect(new URL(String(url)).pathname).toBe("/rest/v1/rpc/save_assessment");
  expect(JSON.parse(String(options?.body))).toMatchObject({
    target_business: business, expected_revision: 0, draft: { categories: data }, take_snapshot: false,
  });
  request.mockResolvedValueOnce(Response.json([]));
  expect(await saveRecord(business, "assessment", data, 0)).toEqual({ ok: false, reason: "conflict" });
});

test("updates atomically and reports stale revisions without retrying", async () => {
  const goals = { items: [] };
  request.mockResolvedValueOnce(Response.json([{ revision: 3 }]));
  expect(await saveRecord(business, "goals", goals, 2)).toEqual({
    ok: true, record: { revision: 3, data: goals },
  });
  const [url, options] = request.mock.calls[0];
  expect(new URL(String(url)).pathname).toBe("/rest/v1/rpc/save_workspace_record");
  expect(JSON.parse(String(options?.body))).toEqual({
    target_business: business, target_module: "goals", new_data: goals, expected_revision: 2,
  });
  request.mockResolvedValueOnce(Response.json([]));
  expect(await saveRecord(business, "goals", goals, 2)).toEqual({ ok: false, reason: "conflict" });
  expect(request).toHaveBeenCalledTimes(2);
});

test("rejects invalid drafts before writing and surfaces database errors", async () => {
  await expect(saveRecord(business, "assessment", { ...data, history: [] }, 0)).rejects.toThrow();
  await expect(saveRecord(business, "assessment", data, -1)).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValueOnce(Response.json({ code: "42501" }, { status: 403 }));
  await expect(saveRecord(business, "assessment", data, 0)).rejects.toMatchObject({ code: "42501" });
});
