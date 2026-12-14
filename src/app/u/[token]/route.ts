import { verifyUnsubscribe } from "@/lib/crm/sequences";
import { serviceClient } from "@/lib/supabase/service";

function page(message: string, status: number) {
  return new Response(message, { status, headers: {
    "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
  } });
}

export async function GET(_: Request, context: { params: Promise<{ token: string }> }) {
  const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET?.trim();
  const unavailable = () => page("Unable to unsubscribe right now. Please try again.", 503);
  if (!secret) return unavailable();
  const scope = verifyUnsubscribe(secret, (await context.params).token);
  if (!scope) return page("Invalid unsubscribe link.", 400);
  try {
    const db = serviceClient();
    if (!db) return unavailable();
    const { error } = await db.rpc("crm_unsubscribe", { p_business: scope.business, p_contact: scope.contact });
    return error ? unavailable() : page("You have been unsubscribed from all follow-up emails from this business.", 200);
  } catch {
    return unavailable();
  }
}

export { GET as POST };

export function HEAD() {
  return new Response(null, { status: 200 });
}
