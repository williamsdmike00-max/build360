export const BUSINESS_STAGES = [
  { value: "exploring", label: "Exploring business ideas", preRevenue: true },
  { value: "validating", label: "Validating a business opportunity", preRevenue: true },
  { value: "preparing_launch", label: "Preparing to launch", preRevenue: true },
  { value: "recently_launched", label: "Recently launched", preRevenue: false },
  { value: "established", label: "Established business", preRevenue: false },
  { value: "struggling", label: "Struggling business", preRevenue: false },
  { value: "expanding", label: "Expanding business", preRevenue: false },
  { value: "preparing_sale", label: "Preparing to sell a business", preRevenue: false },
] as const;

export type BusinessStage = (typeof BUSINESS_STAGES)[number]["value"];

export function isPreRevenue(stage: BusinessStage | null | undefined) {
  return BUSINESS_STAGES.find((s) => s.value === stage)?.preRevenue ?? true;
}

export function stageLabel(stage: string | null | undefined) {
  return BUSINESS_STAGES.find((s) => s.value === stage)?.label ?? "Not set";
}

export const BUSINESS_OBJECTIVES = [
  { value: "extra_income", label: "Generate additional income" },
  { value: "replace_income", label: "Replace employment income" },
  { value: "increase_revenue", label: "Increase revenue" },
  { value: "improve_profit", label: "Improve profitability" },
  { value: "reduce_expenses", label: "Reduce operating expenses" },
  { value: "more_customers", label: "Acquire more customers" },
  { value: "automate", label: "Automate business operations" },
  { value: "recurring_revenue", label: "Develop recurring revenue" },
  { value: "new_markets", label: "Expand into new markets" },
  { value: "less_owner_time", label: "Reduce owner involvement" },
] as const;

export type BusinessObjective = (typeof BUSINESS_OBJECTIVES)[number]["value"];

export const INDUSTRIES = [
  "Automotive services",
  "Beauty and personal care",
  "Cleaning and janitorial",
  "Construction and trades",
  "Consulting and professional services",
  "E-commerce and online retail",
  "Education and coaching",
  "Fitness and wellness",
  "Food and beverage",
  "Health care",
  "Home services",
  "Logistics and transportation",
  "Marketing and creative",
  "Real estate",
  "Retail store",
  "Software and technology",
  "Other",
] as const;

export const LEGAL_STRUCTURES = [
  "Not formed yet",
  "Sole proprietorship",
  "LLC",
  "S corporation",
  "C corporation",
  "Partnership",
  "Nonprofit",
  "Other",
] as const;

export const RISK_TOLERANCE = [
  { value: "low", label: "Low: protect what I have" },
  { value: "medium", label: "Medium: some calculated risk" },
  { value: "high", label: "High: willing to bet big for growth" },
] as const;
