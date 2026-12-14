import { serviceClient } from "@/lib/supabase/service";
import { verifyEmailLink } from "./sequences";

function page(message: string, status: number, button?: string) {
  const form = button ? '<form method="post"><button>' + button + '</button></form>' : "";
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Email preferences</title>' +
    '<main><h1>Email preferences</h1><p>' + message + '</p>' + form + '</main></html>', {
    status, headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; form-action 'self'; frame-ancestors 'none'",
    },
  });
}

type Context = { params: Promise<{ token: string }> };

export function emailAction(action: "unsubscribe" | "confirm", submit: boolean) {
  return async function handler(_: Request, { params }: Context) {
    const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET?.trim();
    const unavailable = () => page("Unable to update preferences. Please try again.", 503);
    if (!secret) return unavailable();
    const scope = verifyEmailLink(secret, (await params).token, action);
    if (!scope) return page("Invalid link.", 400);
    if (!submit) return action === "confirm"
      ? page("Receive follow-up emails from this business?", 200, "Confirm follow-ups")
      : page("Stop all follow-up emails from this business?", 200, "Unsubscribe");

    // Both the button and RFC 8058 one-click POST use the signed URL as authorization.
    try {
      const db = serviceClient();
      if (!db) return unavailable();
      const args = { p_business: scope.business, p_email: scope.email };
      const { data, error } = action === "confirm"
        ? await db.rpc("crm_confirm", { ...args, p_enrollment: scope.enrollment })
        : await db.rpc("crm_unsubscribe", args);
      if (error) return unavailable();
      if (action === "unsubscribe") return page("You have unsubscribed from this business.", 200);
      return page(data ? "Your follow-up emails are confirmed." : "This confirmation is no longer pending.", 200);
    } catch {
      return unavailable();
    }
  };
}
