import type { BusinessProfile } from "./profile-schema";
import { isPreRevenue } from "./constants";

export interface PlannedTask {
  title: string;
  description: string;
  framework_stage: "B" | "U" | "I" | "L" | "D" | "360";
  priority: "high" | "medium" | "low";
}

/**
 * Deterministic starter action plan built from the onboarding profile.
 * It does not use AI. The AI advisor (Phase 3) refines it later.
 * The plan asks for missing information instead of guessing it.
 */
export function buildStarterActionPlan(p: BusinessProfile): PlannedTask[] {
  const tasks: PlannedTask[] = [];
  const preRevenue = isPreRevenue(p.stage as never);

  if (preRevenue) {
    tasks.push(
      {
        title: "Write down the exact problem you solve and for whom",
        description: "One sentence: who has the problem, what it costs them today, and how you fix it.",
        framework_stage: "B",
        priority: "high",
      },
      {
        title: "Talk to 10 potential customers before spending money",
        description: "Ask about the problem and what they pay today. Do not pitch. Record what you learn.",
        framework_stage: "B",
        priority: "high",
      },
      {
        title: "List three competitors and their prices",
        description: "Note what customers like and dislike about each one.",
        framework_stage: "U",
        priority: "medium",
      },
    );
    if (p.startup_budget == null) {
      tasks.push({
        title: "Estimate your startup budget",
        description: "Use the Startup Cost Calculator in the Financial Center to total one-time costs and a cash reserve.",
        framework_stage: "I",
        priority: "high",
      });
    }
    tasks.push({
      title: "Run a break-even check on your price",
      description: "Use the Break-even Calculator to see how many sales per month you need to cover fixed costs.",
      framework_stage: "I",
      priority: "medium",
    });
  } else {
    if (p.monthly_revenue == null || p.monthly_operating_expenses == null) {
      tasks.push({
        title: "Add last month's revenue and expenses",
        description: "Your dashboard stays empty until these are entered. Rough numbers from your bank statement are fine.",
        framework_stage: "I",
        priority: "high",
      });
    }
    if (p.monthly_cogs == null) {
      tasks.push({
        title: "Find your cost of goods sold",
        description: "The direct cost of what you sell (materials, parts, direct labor). Needed for gross margin.",
        framework_stage: "I",
        priority: "medium",
      });
    }
    tasks.push({
      title: "Build a 3-month cash flow forecast",
      description: "Use the Cash Flow Forecast to see whether any month runs short.",
      framework_stage: "I",
      priority: p.stage === "struggling" ? "high" : "medium",
    });
  }

  const objectives = new Set(p.objectives ?? []);
  if (objectives.has("more_customers") || objectives.has("increase_revenue")) {
    tasks.push({
      title: "Calculate your customer acquisition cost",
      description: "Divide last month's marketing spend by new customers. This tells you what growth costs.",
      framework_stage: "360",
      priority: "medium",
    });
  }
  if (objectives.has("improve_profit") || objectives.has("reduce_expenses") || p.stage === "struggling") {
    tasks.push({
      title: "Review prices against your target margin",
      description: "Use the Pricing Calculator to check every product or service earns your target gross margin.",
      framework_stage: "I",
      priority: "high",
    });
  }
  if (objectives.has("automate") || objectives.has("less_owner_time")) {
    tasks.push({
      title: "List the 5 tasks that take most of your week",
      description: "These are the first candidates for a written procedure, delegation or automation.",
      framework_stage: "D",
      priority: "medium",
    });
  }
  if (objectives.has("recurring_revenue")) {
    tasks.push({
      title: "Sketch one subscription or retainer offer",
      description: "Use the Subscription Revenue Calculator to see what 20 subscribers would bring in per month.",
      framework_stage: "I",
      priority: "low",
    });
  }
  if (!p.legal_structure || p.legal_structure === "Not formed yet") {
    tasks.push({
      title: "Check licensing, insurance and business registration for your city",
      description: "Requirements vary by location and industry. Confirm with your local government or a qualified professional.",
      framework_stage: "L",
      priority: preRevenue ? "medium" : "high",
    });
  }

  const order = { high: 0, medium: 1, low: 2 } as const;
  return tasks.sort((a, b) => order[a.priority] - order[b.priority]);
}
