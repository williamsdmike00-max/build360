import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export function nextSendAt(from: Date, delayDays: number | null) {
  if (delayDays === null) return null;
  if (!Number.isInteger(delayDays) || delayDays < 0 || delayDays > 3650) throw new RangeError("Invalid delay");
  return new Date(from.getTime() + delayDays * 86_400_000).toISOString();
}

export function signUnsubscribe(secret: string, business: string, contact: string) {
  if (!secret) throw new Error("Missing signing secret");
  const scope = business + "." + contact;
  return scope + "." + createHmac("sha256", secret).update("unsubscribe:" + scope).digest("hex");
}

export function verifyUnsubscribe(secret: string, token: string) {
  const [business, contact] = token.split(".");
  if (!secret || token.length !== 138 || !z.guid().safeParse(business).success ||
      !z.guid().safeParse(contact).success || !/^[0-9a-f.-]+$/i.test(token)) return null;
  const expected = signUnsubscribe(secret, business, contact);
  return timingSafeEqual(Buffer.from(expected), Buffer.from(token)) ? { business, contact } : null;
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export type EmailTemplate = {
  first_name: string | null;
  company: string | null;
  business_name: string;
  subject: string;
  body: string;
};

export function renderEmail(input: EmailTemplate, url: string) {
  const fill = (value: string) => value.replace(/\{\{(first_name|company)\}\}/g,
    (_, key: "first_name" | "company") => input[key] ?? "");
  const subject = fill(input.subject).replace(/[\p{Cc}\u2028\u2029]+/gu, " ").trim();
  const body = fill(input.body);
  const footer = "Sent by " + input.business_name;
  return {
    subject,
    text: body + "\n\n" + footer + "\nUnsubscribe: " + url,
    html: "<p>" + escapeHtml(body).replace(/\r\n?|\n/g, "<br>") + "</p><hr><small>" +
      escapeHtml(footer) + ' &middot; <a href="' + escapeHtml(url) + '">Unsubscribe</a></small>',
    headers: { "List-Unsubscribe": "<" + url + ">", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}
