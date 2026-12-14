import "server-only";
import { setTimeout as wait } from "node:timers/promises";
import { z } from "zod";
import { serviceClient } from "@/lib/supabase/service";
import { nextSendAt, renderEmail, signEmailLink, type EmailTemplate } from "./sequences";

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
  enrollment_id: string;
  current_step: number;
  attempt: number;
  email: string;
  next_delay: number | null;
};

export function classifyFailure(status: number, attempt: number) {
  if (status === 429 || (status >= 500 && status < 600)) return attempt < 5 ? "retry" : "review";
  return status >= 400 && status < 500 ? "failed" : "review";
}

async function deliver(item: Claim, config: NonNullable<ReturnType<typeof settings>>) {
  const invalid = { status: "review", error: "Invalid recipient or empty subject", id: null };
  if (!z.email().safeParse(item.email).success) return invalid;
  const token = signEmailLink(config.secret, item.business_id, item.email);
  const confirm = item.current_step === 0
    ? config.origin + "/confirm/" + signEmailLink(config.secret, item.business_id, item.email, item.enrollment_id)
    : undefined;
  const message = renderEmail(item, config.origin + "/u/" + token, confirm);
  if (!message.subject) return invalid;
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
      status: classifyFailure(response.status, item.attempt),
      error: "Resend HTTP " + response.status, id: null,
      halt: [401, 403, 429].includes(response.status) || response.status >= 500,
    };
    const { id } = z.object({ id: z.string().min(1).max(128) }).parse(await response.json());
    return { status: "sent", error: null, id };
  } catch {
    return { status: "review", error: "Delivery unconfirmed. Check Resend before retrying.", id: null, halt: true };
  }
}

export async function sendDueEmails() {
  const config = settings();
  if (!config) return { off: true, sent: 0, failed: 0 };
  const db = serviceClient();
  if (!db) return { off: true, sent: 0, failed: 0 };
  const cap = Number(process.env.EMAIL_DAILY_CAP_PER_BUSINESS?.trim() || 100);
  if (!Number.isSafeInteger(cap) || cap < 0) throw new Error("Invalid daily email cap");
  let sent = 0, failed = 0, rescheduled = 0, review = 0;
  const deadline = Date.now() + 105_000;
  let nextRequest = 0;
  for (let i = 0; i < 100 && Date.now() < deadline; i++) {
    // Pace Resend before claiming so the suppression check stays fresh.
    const pause = nextRequest - Date.now();
    if (pause > 0) await wait(pause);
    const { data, error } = await db.rpc("claim_crm_email", { p_cap: cap });
    if (error) throw new Error("Claim failed");
    if (!data) break;
    const item: Claim = data;
    nextRequest = Date.now() + 550;
    const result = await deliver(item, config);
    const finished = await db.rpc("finish_crm_email", {
      p_receipt: item.receipt,
      p_provider: result.id,
      p_error: result.error,
      p_status: result.status,
      p_next: result.error || item.current_step === 0 ? null : nextSendAt(new Date(), item.next_delay),
    });
    if (finished.error) throw new Error("Could not record delivery");
    if (result.status === "retry") rescheduled++;
    else if (result.status === "review") review++;
    else if (result.error) failed++;
    else sent++;
    if ("halt" in result && result.halt) break;
  }
  return { off: false, sent, failed, rescheduled, review };
}
