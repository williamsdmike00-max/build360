import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export function nextSendAt(from: Date, delayDays: number | null) {
  if (delayDays === null) return null;
  if (!Number.isInteger(delayDays) || delayDays < 0 || delayDays > 3650) throw new RangeError("Invalid delay");
  return new Date(from.getTime() + delayDays * 86_400_000).toISOString();
}

type Purpose = "unsubscribe" | "confirm";

function signature(secret: string, purpose: Purpose, scope: string) {
  if (!secret) throw new Error("Missing signing secret");
  return createHmac("sha256", secret).update(purpose + ":" + scope).digest("hex");
}

export function signEmailLink(secret: string, business: string, email: string, enrollment?: string) {
  const scope = Buffer.from(JSON.stringify({ business, email: email.trim().toLowerCase(), enrollment })).toString("base64url");
  return scope + "." + signature(secret, enrollment ? "confirm" : "unsubscribe", scope);
}

export function verifyEmailLink(secret: string, token: string, purpose: Purpose) {
  if (!secret || token.length > 1024 || !/^[A-Za-z0-9_-]+\.[a-f0-9]{64}$/.test(token)) return null;
  const [scope, mac] = token.split(".");
  if (!timingSafeEqual(Buffer.from(signature(secret, purpose, scope)), Buffer.from(mac))) return null;
  const parsed = z.object({
    business: z.guid(), email: z.email(), enrollment: purpose === "confirm" ? z.guid() : z.undefined().optional(),
  }).safeParse(JSON.parse(Buffer.from(scope, "base64url").toString()));
  return parsed.success ? parsed.data : null;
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

export function renderEmail(input: EmailTemplate, url: string, confirmUrl?: string) {
  const fill = (value: string) => value.replace(/\{\{(first_name|company)\}\}/g,
    (_, key: "first_name" | "company") => input[key] ?? "");
  const subject = (confirmUrl ? "Confirm you want follow-ups from " + input.business_name : fill(input.subject)).replace(/[\p{Cc}\u2028\u2029]+/gu, " ").trim();
  const body = confirmUrl ? "If you requested follow-up emails, confirm below. Otherwise, ignore this email." : fill(input.body);
  const link = confirmUrl ? '<p><a href="' + escapeHtml(confirmUrl) + '">Confirm follow-ups</a></p>' : "";
  const footer = "Sent by " + input.business_name;
  return {
    subject,
    text: body + (confirmUrl ? "\n\nConfirm follow-ups: " + confirmUrl : "") + "\n\n" + footer + "\nUnsubscribe: " + url,
    html: "<p>" + escapeHtml(body).replace(/\r\n?|\n/g, "<br>") + "</p>" + link + "<hr><small>" +
      escapeHtml(footer) + ' &middot; <a href="' + escapeHtml(url) + '">Unsubscribe</a></small>',
    headers: { "List-Unsubscribe": "<" + url + ">", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}
