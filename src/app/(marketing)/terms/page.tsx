import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service">
      <p>These terms will describe the rules for using BUILD360, account responsibilities, subscriptions and billing, acceptable use, intellectual property, limitations of liability and how disputes are handled.</p>
    </LegalPage>
  );
}
