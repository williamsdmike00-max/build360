import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { GET as unsubscribe, POST } from "@/app/u/[token]/route";
import { signUnsubscribe } from "@/lib/crm/sequences";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/service", () => ({ serviceClient: () => ({ rpc }) }));
const send = vi.fn();
const item = {
  receipt: "receipt", business_id: "ae042180-0053-49c6-aafb-790c4aa27b41",
  contact_id: "362a4005-3906-4d34-87c5-8095d396868a", email: "a@example.org",
  business_name: "Ledger", subject: "Welcome", body: "Hi {{first_name}}", first_name: "Jo", next_delay: null,
};
const token = signUnsubscribe("secret", item.business_id, item.contact_id);
const request = new Request("https://example.org/api/cron/sequences", { headers: { authorization: "Bearer cron" } });

describe("email endpoints", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "cron");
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
    expect(rpc).toHaveBeenNthCalledWith(1, "claim_crm_email");
    const [url, init] = send.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers["Idempotency-Key"]).toBe("crm/receipt");
    const mail = JSON.parse(init.body);
    expect(mail.headers["List-Unsubscribe"]).toBe("<https://example.org/u/" + token + ">");
    expect(mail.html).toContain(token);
    expect(mail.text).toContain("Hi Jo");
    expect(rpc).toHaveBeenNthCalledWith(2, "finish_crm_email", {
      p_receipt: "receipt", p_provider: "provider", p_error: null, p_next: null,
    });
    await GET(request);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("records ambiguous failures without persisting exception contents", async () => {
    rpc.mockResolvedValueOnce({ data: item });
    send.mockRejectedValueOnce(new Error("sensitive"));
    expect(await (await GET(request)).json()).toMatchObject({ failed: 1 });
    expect(rpc.mock.calls[1][1].p_error).toMatch(/unconfirmed/);
    expect(rpc.mock.calls[1][1].p_error).not.toContain("sensitive");
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("leaves the rest of the queue alone after a rate limit", async () => {
    rpc.mockResolvedValueOnce({ data: item });
    send.mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect(await (await GET(request)).json()).toMatchObject({ failed: 1 });
    expect(rpc.mock.calls[1][1].p_error).toBe("Resend HTTP 429");
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it("rejects multiple recipients from stored contact data", async () => {
    rpc.mockResolvedValueOnce({ data: { ...item, email: "a@example.org,b@example.org" } });
    expect(await (await GET(request)).json()).toMatchObject({ failed: 1 });
    expect(send).not.toHaveBeenCalled();
  });

  it("validates before touching the database for link and one-click requests", async () => {
    expect((await unsubscribe(request, { params: Promise.resolve({ token: "bad" }) })).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
    for (const handler of [unsubscribe, POST]) {
      expect((await handler(request, { params: Promise.resolve({ token }) })).status).toBe(200);
      expect(rpc).toHaveBeenCalledWith("crm_unsubscribe", { p_business: item.business_id, p_contact: item.contact_id });
    }
  });
});
