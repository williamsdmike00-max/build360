export const modules = [
  ["market-research", "Market Research", "Search"],
  ["marketing", "Marketing Center", "Megaphone"],
  ["operations", "Operations", "Settings2"],
  ["projects", "Project Management", "ListTodo"],
  ["risk", "Risk and Compliance", "ShieldCheck"],
  ["leadership", "Leadership and Staffing", "Users"],
  ["technology", "Technology and Automation", "Cpu"],
  ["quality", "Quality Assurance", "CircleCheck"],
  ["documents", "Business Documents", "FolderOpen"],
  ["goals", "Goals and KPIs", "Target"],
] as const;

export type TrackerModule = (typeof modules)[number][0];

export type WorkItem = {
  id: string;
  title: string;
  done: boolean;
  due: string;
  owner?: string;
  baseline?: string;
  target?: string;
  actual?: string;
  note?: string;
};

export const framework = [
  [
    "B",
    "Business Validation",
    "Test the problem, demand, price, and feasibility before committing capital.",
  ],
  [
    "U",
    "Understand the Market",
    "Compare competitors and alternatives. Document segments, barriers, and where you can stand out.",
  ],
  [
    "I",
    "Income and Investment",
    "Work through costs, pricing, break-even, cash requirements, and alternative scenarios.",
  ],
  [
    "L",
    "Launch Strategy",
    "Translate business requirements and launch goals into milestones and a 30-, 60-, and 90-day plan.",
  ],
  [
    "D",
    "Develop Systems",
    "Document who does what, how work gets delivered, and how you measure quality.",
  ],
  [
    "360",
    "Continuous Improvement",
    "Track results, identify causes of gaps, and revisit assumptions when evidence changes.",
  ],
] as const;
export const areas: Record<TrackerModule, [string, string[], string]> = {
  "market-research": [
    "Record your research, evidence, and source links as you learn about buyers and competitors.",
    [
      "SWOT analysis",
      "PESTLE analysis",
      "Customer segments",
      "Competitor and pricing comparison",
      "Market positioning",
      "Acquisition opportunities",
    ],
    "Research item",
  ],
  marketing: [
    "Track experiments and turn customer evidence into a practical acquisition plan.",
    [
      "Customer acquisition channel",
      "Brand positioning",
      "Campaign or funnel",
      "Retention experiment",
    ],
    "Marketing initiative",
  ],
  operations: [
    "Define repeatable work so you can deliver reliably as your business grows.",
    [
      "Standard operating procedure",
      "Supplier or inventory process",
      "Customer service procedure",
      "Operating report",
    ],
    "Process",
  ],
  projects: [
    "Track responsibilities, milestones, dependencies, and deadlines.",
    [
      "30-day milestone",
      "60-day milestone",
      "90-day milestone",
      "Launch budget and vendor selection",
    ],
    "Task",
  ],
  risk: [
    "Record known risks, verification sources, and the actions needed to resolve them.",
    [
      "Licensing and registration",
      "Insurance review",
      "Financial exposure",
      "Safety obligation",
      "Demand validation",
    ],
    "Risk",
  ],
  leadership: [
    "Record responsibilities, leadership plans, and development priorities.",
    [
      "Role and responsibilities",
      "Delegation plan",
      "Training or development goal",
      "Performance check-in",
    ],
    "People initiative",
  ],
  technology: [
    "Plan technology purchases and document automation opportunities.",
    [
      "Technology requirement",
      "Tool comparison",
      "Automation opportunity",
      "Integration review",
    ],
    "Technology item",
  ],
  quality: [
    "Capture quality checks, root causes, and corrective actions.",
    [
      "Quality check",
      "Customer feedback",
      "Root cause analysis",
      "Corrective action",
    ],
    "Quality item",
  ],
  documents: [
    "Keep a register of your business documents and their locations. Export your working plan from Business Plan.",
    [
      "Registration and licensing records",
      "Financial records",
      "Operating procedures",
    ],
    "Document reference",
  ],
  goals: [
    "Give each priority a measurable target and a review date.",
    [
      "Revenue target",
      "Customer acquisition target",
      "Profitability target",
      "Operational target",
    ],
    "Goal or KPI",
  ],
};
