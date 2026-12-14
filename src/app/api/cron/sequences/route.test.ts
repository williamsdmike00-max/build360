import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { GET as unsubscribe, POST } from "@/app/u/[token]/route";
import { signEmailLink } from "@/lib/crm/sequences";
import { GET as confirm, POST as activate } from "@/app/confirm/[token]/route";
import { classifyFailure } from "@/lib/crm/sequence-sender";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("node:timers/promises", () => ({ setTimeout: async () => {} }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({ serviceClient: () => ({ rpc }) }));
const send = vi.fn();
const item = {
  receipt: "receipt", business_id: "ae042180-0053-49c6-aafb-790c4aa27b41",
  attempt: 1, current_step: 1, enrollment_id: "362a4005-3906-4d34-87c5-8095d396868a", email: "a@example.org",
  business_name: "Ledger", subject: "Welcome", body: "Hi {{first_name}}", first_name: "Jo", next_delay: null,
};
const token = signEmailLink("secret", item.business_id, item.email);
const request = new Request("https://example.org/api/cron/sequences", { headers: { authorization: "Bearer cron" } });

describe("email endpoints", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "cron");
    vi.stubEnv("EMAIL_DAILY_CAP_PER_BUSINESS", "");
    vi.stubEnv("RESEND_API_KEY", "key");
    vi.stubEnv("EMAIL_FROM", "hello@example.org");
    vi.stubEnv("EMAIL_UNSUBSCRIBE_SECRET", "secret");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.org");
    vi.stubGlobal("fetch", send);
    rpc.mockResolvedValue({ data: null, error: null });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it("fails closed without valid cron authentication", async () => {
    expect((await GET(new Request(request.url))).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(request)).status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each(["RESEND_API_KEY", "EMAIL_FROM", "EMAIL_UNSUBSCRIBE_SECRET", "NEXT_PUBLIC_SITE_URL"])(
    "leaves pending rows untouched without %s", async (key) => {
      vi.stubEnv(key, " ");
      expect(await (await GET(request)).json()).toMatchObject({ off: true });
      expect(rpc).not.toHaveBeenCalled();
      expect(send).not.toHaveBeenCalled();
    });

  it("uses the claimed receipt and sends the same signed link in both headers and content", async () => {
    rpc.mockResolvedValueOnce({ data: item });
    send.mockResolvedValueOnce(Response.json({ id: "provider" }));
    expect(await (await GET(request)).json()).toMatchObject({ sent: 1 });
    expect(rpc).toHaveBeenNthCalledWith(1, "claim_crm_email", { p_cap: 100 });
    const [url, init] = send.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers["Idempotency-Key"]).toBe("crm/receipt");
    const mail = JSON.parse(init.body);
    expect(mail.headers["List-Unsubscribe"]).toBe("<https://example.org/u/" + token + ">");
    expect(mail.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(mail.html).toContain(token);
    expect(mail.text).toContain("Hi Jo");
    expect(rpc).toHaveBeenNthCalledWith(2, "finish_crm_email", {
      p_receipt: "receipt", p_status: "sent", p_provider: "provider", p_error: null, p_next: null,
    });
    await GET(request);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("caps a continuously busy run at 100 individually claimed emails", async () => {
    let claims = 0;
    rpc.mockImplementation(async (name) => ({
      data: name === "claim_crm_email" ? { ...item, receipt: String(++claims) } : null,
    }));
    send.mockImplementation(async () => Response.json({ id: "provider" }));
    expect(await (await GET(request)).json()).toMatchObject({ sent: 100 });
    expect(claims).toBe(100);
    expect(send).toHaveBeenCalledTimes(100);
  });

  it("records ambiguous failures without persisting exception contents", async () => {
    rpc.mockResolvedValueOnce({ data: item });
    send.mockRejectedValueOnce(new Error("sensitive"));
    expect(await (await GET(request)).json()).toMatchObject({ review: 1 });
    expect(rpc.mock.calls[1][1].p_error).toMatch(/unconfirmed/);
    expect(rpc.mock.calls[1][1].p_error).not.toContain("sensitive");
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("reschedules a rate-limited step without failing the enrollment", async () => {
    rpc.mockResolvedValueOnce({ data: item });
    send.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect(await (await GET(request)).json()).toMatchObject({ rescheduled: 1, failed: 0 });
    expect(rpc.mock.calls[1][1]).toMatchObject({ p_error: "Resend HTTP 429", p_status: "retry" });
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("rejects multiple recipients from stored contact data", async () => {
    rpc.mockResolvedValueOnce({ data: { ...item, email: "a@example.org,b@example.org" } });
    expect(await (await GET(request)).json()).toMatchObject({ review: 1 });
    expect(send).not.toHaveBeenCalled();
  });

  it.each([429, 500, 503, 599])("bounds retries for HTTP %i", (status) => {
    expect(classifyFailure(status, 1)).toBe("retry");
    expect(classifyFailure(status, 4)).toBe("retry");
    expect(classifyFailure(status, 5)).toBe("review");
  });

  it("reuses the receipt across retries and stops for review on the fifth attempt", async () => {
    for (const attempt of [4, 5]) {
      rpc.mockResolvedValueOnce({ data: { ...item, attempt } });
      send.mockResolvedValueOnce(new Response(null, { status: 503 }));
      await GET(request);
    }
    expect(send.mock.calls.map(([, init]) => init.headers["Idempotency-Key"])).toEqual(["crm/receipt", "crm/receipt"]);
    expect(rpc.mock.calls[1][1].p_status).toBe("retry");
    expect(rpc.mock.calls[3][1].p_status).toBe("review");
  });

  it("marks definite rejections failed", () => {
    expect(classifyFailure(422, 1)).toBe("failed");
    expect(classifyFailure(403, 1)).toBe("failed");
  });

  it("shows a form on GET and accepts RFC 8058 POST", async () => {
    const context = { params: Promise.resolve({ token }) };
    expect((await unsubscribe(request, { params: Promise.resolve({ token: "bad" }) })).status).toBe(400);
    expect(await (await unsubscribe(request, context)).text()).toContain('<form method="post">');
    expect(rpc).not.toHaveBeenCalled();
    const post = new Request(request.url, { method: "POST", body: new URLSearchParams("List-Unsubscribe=One-Click") });
    expect((await POST(post, context)).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("crm_unsubscribe", { p_business: item.business_id, p_email: item.email });
  });

  it("sends only the confirmation and waits for a signed POST", async () => {
    vi.stubEnv("EMAIL_DAILY_CAP_PER_BUSINESS", "17");
    rpc.mockResolvedValueOnce({ data: { ...item, current_step: 0, next_delay: 0 } });
    send.mockResolvedValueOnce(Response.json({ id: "provider" }));
    await GET(request);
    expect(rpc.mock.calls[0][1]).toEqual({ p_cap: 17 });
    expect(rpc.mock.calls[1][1].p_next).toBeNull();
    const mail = JSON.parse(send.mock.calls[0][1].body);
    const link = signEmailLink("secret", item.business_id, item.email, item.enrollment_id);
    expect(mail.subject).toBe("Confirm you want follow-ups from Ledger");
    expect(mail.html).toContain("/confirm/" + link);
    expect(mail.text).not.toContain("Hi Jo");
    rpc.mockClear();
    const context = { params: Promise.resolve({ token: link }) };
    expect(await (await confirm(request, context)).text()).toContain("Confirm follow-ups");
    expect((await activate(request, { params: Promise.resolve({ token }) })).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
    await activate(new Request(request.url, { method: "POST" }), context);
    expect(rpc).toHaveBeenCalledWith("crm_confirm", {
      p_business: item.business_id, p_email: item.email, p_enrollment: item.enrollment_id,
    });
  });
});
