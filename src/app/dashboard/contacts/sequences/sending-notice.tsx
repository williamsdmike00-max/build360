import { sendingConfigured } from "@/lib/crm/sequence-sender";

export function SendingNotice() {
  if (sendingConfigured()) return null;
  return (
    <div role="status" className="border-l-2 border-gold bg-card p-4 text-sm">
      <p className="font-medium">Email sending is off until a sending domain is connected</p>
      <p className="mt-1 text-muted-foreground">You can enroll contacts now. Queued emails will stay pending.</p>
    </div>
  );
}
