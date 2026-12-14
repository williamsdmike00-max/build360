import { describe, expect, it } from "vitest";
import { nextSendAt, renderEmail, signEmailLink, verifyEmailLink } from "./sequences";

const business = "ae042180-0053-49c6-aafb-790c4aa27b41";
const contact = "362a4005-3906-4d34-87c5-8095d396868a";

describe("sequence logic", () => {
  it("escapes the template, substitutions and footer exactly once and keeps headers single-line", () => {
    const message = renderEmail({
      subject: "Hi {{first_name}}",
      body: "<a>\n{{company}} {{first_name}}",
      company: "A&B's {{first_name}}",
      first_name: 'Jo\r\n"<>',
      business_name: "<script>",
    }, "https://example.org/u/token");
    expect(message.subject).toBe('Hi Jo "<>');
    expect(message.html).toContain("&lt;a&gt;<br>A&amp;B&#39;s {{first_name}} Jo<br>&quot;&lt;&gt;");
    expect(message.html).toContain("Sent by &lt;script&gt;");
    expect(message.text).toContain("Unsubscribe: https://example.org/u/token");
    expect(message.headers["List-Unsubscribe"]).toBe("<https://example.org/u/token>");
  });

  it("uses empty text for missing fields", () => {
    expect(renderEmail({ subject: "Hello {{first_name}}", body: "{{company}}!", business_name: "Shop",
      company: null, first_name: null }, "https://example.org").html).toContain("<p>!</p>");
  });

  it("schedules elapsed UTC days, including immediate and final steps", () => {
    const from = new Date("2026-03-08T01:30:00-06:00");
    expect(nextSendAt(from, 1)).toBe("2026-03-09T07:30:00.000Z");
    expect(nextSendAt(from, 0)).toBe(from.toISOString());
    expect(nextSendAt(from, null)).toBeNull();
    for (const delay of [-1, 1.2, 3651]) expect(() => nextSendAt(from, delay)).toThrow();
  });

  it("binds the action, business, normalized recipient and confirmation enrollment", () => {
    const email = "jo@example.org";
    const token = signEmailLink("key", business, " Jo@Example.ORG ");
    const confirm = signEmailLink("key", business, email, contact);
    expect(verifyEmailLink("key", token, "unsubscribe")).toEqual({ business, email });
    expect(verifyEmailLink("key", confirm, "confirm")).toEqual({ business, email, enrollment: contact });
    expect(verifyEmailLink("key", token, "confirm")).toBeNull();
    expect(verifyEmailLink("key", confirm, "unsubscribe")).toBeNull();
    expect(verifyEmailLink("other", token, "unsubscribe")).toBeNull();
    for (const replacement of [signEmailLink("key", contact, email), signEmailLink("key", business, "else@example.org")]) {
      const tampered = replacement.split(".")[0] + "." + token.split(".")[1];
      expect(verifyEmailLink("key", tampered, "unsubscribe")).toBeNull();
    }
  });
});
