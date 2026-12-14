import { emailAction } from "@/lib/crm/email-action";

export const GET = emailAction("unsubscribe", false);
export const POST = emailAction("unsubscribe", true);
