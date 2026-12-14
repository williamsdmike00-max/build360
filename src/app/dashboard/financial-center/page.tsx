import type { Metadata } from "next";
import { getPrimaryBusiness, requireUser } from "@/lib/auth";
import { getRecord } from "@/lib/workspace/store";
import { addScenario } from "@/lib/workspace/forecast-editor";
import { FinancialPanels } from "./forecast-panel";

export const metadata: Metadata = { title: "Financial Center" };

export default async function FinancialCenterPage() {
  const user = await requireUser();
  const business = await getPrimaryBusiness(user.id);
  const record = business && await getRecord(business.id, "forecast");
  const month = new Date().toISOString().slice(0, 7);
  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <p className="kicker mb-3">Income and investment</p>
        <h1 className="display text-5xl leading-none">Financial Center</h1>
        <p className="mt-4 max-w-3xl text-muted-foreground">
          Every result uses precise decimal math and the formula shown on each card. Results are only as good as the
          numbers you enter. Empty fields are treated as unknown, never as zero.
        </p>
      </div>
      <FinancialPanels key={business?.id} businessId={business?.id ?? ""} currency={business?.currency ?? "USD"} month={month}
        initial={record?.data ?? addScenario({ scenarios: [], active: 0, actuals: {} }, month)}
        revision={record?.revision ?? 0} />
    </div>
  );
}
