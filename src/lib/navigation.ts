import {
  Bot,
  Briefcase,
  Columns3,
  ClipboardCheck,
  Cpu,
  FileText,
  FolderOpen,
  Gauge,
  GraduationCap,
  KanbanSquare,
  LayoutDashboard,

  Megaphone,
  Search,
  Settings,
  ShieldAlert,
  Target,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface ModuleNavItem {
  slug: string;
  label: string;
  icon: LucideIcon;
  /** Build phase that delivers the module (see docs/ROADMAP.md). */
  phase: number;
  summary: string;
}

/** Every major module is one click from the sidebar (spec section 7). */
export const MODULES: ModuleNavItem[] = [
  { slug: "", label: "Overview", icon: LayoutDashboard, phase: 1, summary: "Your business at a glance." },
  { slug: "contacts", label: "Contacts", icon: Users, phase: 1, summary: "Every lead and customer, with notes, history and follow-ups." },
  { slug: "pipeline", label: "Pipeline", icon: Columns3, phase: 1, summary: "Drag deals from new lead to won and see what's in play." },
  { slug: "advisor", label: "AI Business Advisor", icon: Bot, phase: 3, summary: "Ask anything in plain English and get answers from specialist advisors." },
  { slug: "assessment", label: "Business Assessment", icon: ClipboardCheck, phase: 2, summary: "Your 100-point readiness score with evidence, gaps and decision gates." },
  { slug: "business-plan", label: "Business Plan", icon: FileText, phase: 4, summary: "Generate, edit and export a lender-, investor- or internal-ready plan." },
  { slug: "market-research", label: "Market Research", icon: Search, phase: 4, summary: "SWOT, PESTLE, competitors and target customer profiles with cited sources." },
  { slug: "financial-center", label: "Financial Center", icon: Wallet, phase: 1, summary: "Calculators, forecasts and scenarios built on precise, tested math." },
  { slug: "marketing", label: "Marketing Center", icon: Megaphone, phase: 5, summary: "Customer acquisition plans, campaigns and funnels." },
  { slug: "operations", label: "Operations", icon: Briefcase, phase: 5, summary: "Standard operating procedures, scheduling and vendor management." },
  { slug: "projects", label: "Project Management", icon: KanbanSquare, phase: 2, summary: "Tasks, milestones, deadlines and 30/60/90-day plans." },
  { slug: "risk", label: "Risk and Compliance", icon: ShieldAlert, phase: 5, summary: "Business risks, licensing and insurance checklists." },
  { slug: "leadership", label: "Leadership and Staffing", icon: UserCog, phase: 5, summary: "Hiring, delegation and performance management." },
  { slug: "technology", label: "Technology and Automation", icon: Cpu, phase: 5, summary: "Software recommendations and automation opportunities." },
  { slug: "quality", label: "Quality Assurance", icon: Gauge, phase: 5, summary: "Process checks, root cause analysis and corrective actions." },
  { slug: "documents", label: "Business Documents", icon: FolderOpen, phase: 4, summary: "Your plans, reports and files in one place." },
  { slug: "goals", label: "Goals and KPIs", icon: Target, phase: 2, summary: "Track the numbers that matter for your stage." },
  { slug: "resources", label: "Resource Center", icon: GraduationCap, phase: 5, summary: "Guides and templates for every stage of business." },
  { slug: "settings", label: "Account Settings", icon: Settings, phase: 2, summary: "Your profile, business details and subscription." },
];

export const moduleHref = (slug: string) => (slug ? `/dashboard/${slug}` : "/dashboard");

