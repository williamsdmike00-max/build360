import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>This policy will explain what information BUILD360 collects, how it is used and stored, which service providers process it (such as hosting, authentication, payments and AI providers), and how you can export or delete your data.</p>
    </LegalPage>
  );
}
