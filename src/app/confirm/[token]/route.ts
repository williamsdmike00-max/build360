import { emailAction } from "@/lib/crm/email-action";

export const GET = emailAction("confirm", false);
export const POST = emailAction("confirm", true);
