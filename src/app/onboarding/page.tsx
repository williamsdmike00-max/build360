import type { Metadata } from "next";
import { requireUser, getPrimaryBusiness } from "@/lib/auth";
import { Logo } from "@/components/brand/logo";
import { OnboardingWizard } from "./wizard";

export const metadata: Metadata = { title: "Set up your business" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const business = await getPrimaryBusiness(user.id);
  return (
    <main id="main" className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-3xl items-center px-4">
          <Logo />
        </div>
      </header>
      <div className="mx-auto max-w-3xl px-4 py-10">
        <OnboardingWizard initial={business ?? undefined} firstName={user.fullName?.split(" ")[0]} />
      </div>
    </main>
  );
}
