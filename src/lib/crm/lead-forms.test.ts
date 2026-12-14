import { describe, expect, it } from "vitest";
import { defaultFields, formSettings, leadEmbeds, leadPayload } from "./lead-forms";
import { leadIpHash, leadToken, verifyLeadToken } from "./lead-signature";

const id = "362a4005-3906-4d34-87c5-8095d396868a";
const valid = { name: "Jane Doe", email: "jane@example.com" };

describe("lead forms", () => {
  it("normalizes visitor data and discards CRM overrides", () => {
    expect(leadPayload.parse({
      name: " Jane  Doe ", email: " JANE@Example.com ", phone: " 555 ", message: " Hello ",
      tags: ["vip"], business_id: id, status: "customer", stage_id: id, token: "secret",
    })).toEqual({ ...valid, phone: "555", message: "Hello" });
  });

  it.each([
    { name: "  " }, { name: "a".repeat(101) }, { email: "bad@" }, { email: "a@-test.com" },
    { phone: "1".repeat(41) }, { company: "x".repeat(201) }, { message: "x".repeat(4001) },
    { message: {} }, { message: "a\0b" }, { email: null },
  ])("rejects invalid fields %#", (patch) => {
    expect(leadPayload.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it("uses the CRM tag rules and treats unchecked settings as false", () => {
    expect(formSettings.parse({
      name: " Inquiry ", success_message: "Thanks", tags: " VIP, vip; Web ", stage_id: "", phone: "on",
    })).toEqual({
      name: "Inquiry", success_message: "Thanks", tags: ["vip", "web"], stage_id: null,
      fields: { phone: true, company: false, message: false },
    });
  });

  it("builds both embeds with only the requested fields and a fresh token fetch", () => {
    const { link, iframe, html } = leadEmbeds("https://example.org/", id, defaultFields);
    expect(link).toBe("https://example.org/f/" + id);
    expect(iframe).toContain(`src="${link}"`);
    expect(html).toContain(`action="https://example.org/api/lead-forms/${id}"`);
    for (const field of ["name", "email", "phone", "message", "website", "token"]) {
      expect(html).toContain(`name="${field}"`);
    }
    expect(html).not.toContain('name="company"');
    expect(html).toContain("fetch(form.action");
    expect(() => leadEmbeds("javascript:alert(1)", id, defaultFields)).toThrow();
    expect(() => leadEmbeds(link, '"><script>', defaultFields)).toThrow();
  });

  it("binds the fill window to a form and signing secret", () => {
    const start = 1800000000000;
    const token = leadToken("salt", id, start);
    expect(verifyLeadToken("salt", id, token, start + 1999)).toBe(false);
    expect(verifyLeadToken("salt", id, token, start + 2000)).toBe(token.split(".")[1]);
    expect(verifyLeadToken("salt", id, token, start + 3600001)).toBe(false);
    expect(verifyLeadToken("salt", "other", token, start + 5000)).toBe(false);
    expect(verifyLeadToken("other", id, token, start + 5000)).toBe(false);
    expect(verifyLeadToken("salt", id, "bogus", start + 5000)).toBe(false);
  });

  it("hashes the last forwarded address independently of untrusted prefixes", () => {
    const headers = new Headers({ "x-forwarded-for": "fake, 192.0.2.1" });
    const hash = leadIpHash("salt", headers);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).toBe(leadIpHash("salt", new Headers({ "x-real-ip": "192.0.2.1" })));
    expect(hash).not.toBe(leadIpHash("other", headers));
  });
});
