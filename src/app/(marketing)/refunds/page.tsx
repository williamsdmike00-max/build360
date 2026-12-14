import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Refund and Cancellation Policy" };

export default function RefundsPage() {
  return (
    <LegalPage title="Refund and Cancellation Policy">
      <p>This policy will explain how to cancel a subscription, when cancellation takes effect, and whether and how refunds are issued.</p>
    </LegalPage>
  );
}
