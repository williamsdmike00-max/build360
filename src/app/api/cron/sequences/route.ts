import { timingSafeEqual } from "node:crypto";
import { sendDueEmails } from "@/lib/crm/sequence-sender";

export const maxDuration = 120;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    return Response.json(await sendDueEmails(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Sequence processing interrupted" }, { status: 503 });
  }
}

export function HEAD() {
  return new Response(null, { status: 405 });
}
