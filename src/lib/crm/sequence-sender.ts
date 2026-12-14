import "server-only";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
import { serviceClient } from "@/lib/supabase/service";
import { nextSendAt, renderEmail, signUnsubscribe, type EmailTemplate } from "./sequences";

function settings() {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET?.trim();
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!key || !from || !secret || !site || !URL.canParse(site)) return null;
  const { origin, protocol, hostname } = new URL(site);
  if (protocol !== "https:" && !(protocol === "http:" && hostname === "localhost" && process.env.NODE_ENV !== "production")) return null;
  return { key, from, secret, origin };
}

export function sendingConfigured() {
  return Boolean(settings() && process.env.SUPABASE_SECRET_KEY?.trim() && process.env.CRON_SECRET?.trim());
}

type Claim = EmailTemplate & {
  receipt: string;
  business_id: string;
  contact_id: string;
  email: string | null;
  next_delay: number | null;
};

async function deliver(item: Claim, config: NonNullable<ReturnType<typeof settings>>) {
  const token = signUnsubscribe(config.secret, item.business_id, item.contact_id);
  const message = renderEmail(item, config.origin + "/u/" + token);
  if (!z.email().safeParse(item.email).success || !message.subject) {
    return { error: "Invalid recipient or empty subject", id: null };
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(6000),
      headers: {
        Authorization: "Bearer " + config.key,
        "Content-Type": "application/json",
        "Idempotency-Key": "crm/" + item.receipt,
      },
      body: JSON.stringify({ from: config.from, to: [item.email], ...message }),
    });
    if (!response.ok) return {
      error: "Resend HTTP " + response.status, id: null,
      halt: response.status !== 422 && response.status !== 400,
    };
    const { id } = z.object({ id: z.string().min(1).max(128) }).parse(await response.json());
    return { error: null, id };
  } catch {
    return { error: "Delivery unconfirmed. Check Resend before retrying.", id: null, halt: true };
  }
}

export async function sendDueEmails() {
  const config = settings();
  if (!config) return { off: true, sent: 0, failed: 0 };
  const db = serviceClient();
  if (!db) return { off: true, sent: 0, failed: 0 };
  let sent = 0, failed = 0;
  const deadline = Date.now() + 45_000;
  for (let i = 0; i < 10 && Date.now() < deadline; i++) {
    const { data, error } = await db.rpc("claim_crm_email");
    if (error) throw new Error("Claim failed");
    if (!data) break;
    const item: Claim = data;
    const result = await deliver(item, config);
    const finished = await db.rpc("finish_crm_email", {
      p_receipt: item.receipt,
      p_provider: result.id,
      p_error: result.error,
      p_next: result.error ? null : nextSendAt(new Date(), item.next_delay),
    });
    if (finished.error) throw new Error("Could not record delivery");
    if (result.error) failed++;
    else sent++;
    if (result.halt) break;
    // Pace calls before claiming another contact, never while holding a claim.
    if (result.id && i < 9) await wait(550);
  }
  return { off: false, sent, failed };
}
