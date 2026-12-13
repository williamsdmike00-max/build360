import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { CalculatorsPanel } from "./calculators-panel";

export const metadata: Metadata = { title: "Financial Center" };

export default async function FinancialCenterPage() {
  const user = await requireUser();
  const business = await getPrimaryBusiness(user.id);
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
          <Wallet className="size-6 text-gold" /> Financial Center
        </h1>
        <p className="max-w-3xl text-muted-foreground">
          Every result uses precise decimal math and the formula shown on each card. Results are only as good as the
          numbers you enter. Empty fields are treated as unknown, never as zero.
        </p>
      </div>
      <CalculatorsPanel currency={business?.currency ?? "USD"} />
    </div>
  );
}
