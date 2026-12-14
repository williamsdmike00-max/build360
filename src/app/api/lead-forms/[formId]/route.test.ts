import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, OPTIONS, POST } from "./route";
import { proofDigest, submissionProof } from "@/lib/crm/lead-signature";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/crm/lead-client", () => ({ leadClient: () => ({ rpc }) }));

const formId = "362a4005-3906-4d34-87c5-8095d396868a";
const context = { params: Promise.resolve({ formId }) };
const url = "https://example.org/api/lead-forms/" + formId;
const visitor = { name: "Jane", email: "Jane@example.org" };

function send(body: BodyInit, headers: Record<string, string> = {}) {
  return POST(new Request(url, { method: "POST", body, headers }), context);
}

describe("public lead endpoint", () => {
  let token: string;
  beforeEach(async () => {
    vi.stubEnv("LEAD_FORM_IP_SALT", "secret");
    vi.useFakeTimers();
    token = (await (await GET(new Request(url), context)).json()).token;
    vi.advanceTimersByTime(2000);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    rpc.mockReset();
  });

  it("handles preflight, honeypots and malformed submissions without touching Supabase", async () => {
    expect(OPTIONS().headers.get("access-control-allow-origin")).toBe("*");
    expect(await (await send(new URLSearchParams({ website: "bot" }))).json()).toEqual({ code: "ok" });
    expect((await send(new URLSearchParams(visitor))).status).toBe(400);
    expect((await send("{", { "content-type": "application/json" })).status).toBe(400);
    expect((await send("x".repeat(65537))).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("replaces injected routing and proof data, forwarding only a hashed IP", async () => {
    rpc.mockResolvedValue({ data: "ok" });
    const response = await send(JSON.stringify({ ...visitor, token, proof: "fake", business_id: formId }), {
      "content-type": "application/json", "x-forwarded-for": "192.0.2.1",
    });
    expect(await response.json()).toEqual({ code: "ok" });
    const proof = submissionProof("secret", formId);
    expect(proof).not.toEqual(proofDigest("secret", formId));
    expect(proof).not.toEqual(submissionProof("secret", "other"));
    expect(rpc).toHaveBeenCalledWith("submit_lead_form", {
      form_id: formId, submission_id: token.split(".")[1], ip_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
      payload: { name: "Jane", email: "jane@example.org", proof },
    });
  });

  it("passes the same signed submission ID on replay and rejects a swapped UUID", async () => {
    rpc.mockResolvedValue({ data: "ok" });
    for (const submission_id of ["first", "second"]) {
      expect(await (await send(new URLSearchParams({ ...visitor, token, submission_id }))).json()).toEqual({ code: "ok" });
    }
    const id = token.split(".")[1];
    expect(rpc.mock.calls.map(([, args]) => args.submission_id)).toEqual([id, id]);
    const fresh = (await (await GET(new Request(url), context)).json()).token.split(".")[1];
    expect(fresh).not.toBe(id);
    expect((await send(new URLSearchParams({ ...visitor, token: token.replace(id, fresh) }))).status).toBe(400);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("handles encoded forms, browser redirects and rate limits", async () => {
    const body = new URLSearchParams({ ...visitor, token });
    rpc.mockResolvedValueOnce({ data: "limited" }).mockResolvedValueOnce({ data: "ok" });
    expect((await send(body)).status).toBe(429);
    const response = await send(body, { accept: "text/html" });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/f/" + formId + "?result=ok");
  });
});
