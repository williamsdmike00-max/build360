import Link from "next/link";
import {
  BarChart3,
  Calculator,
  ClipboardCheck,
  Compass,
  FileText,
  Lightbulb,
  Rocket,
  Settings2,
  ShieldCheck,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BreakEvenDemo } from "@/components/marketing/break-even-demo";
import { BUSINESS_STAGES } from "@/lib/business/constants";

const FRAMEWORK = [
  { letter: "B", name: "Business Validation", text: "Find out if your idea is worth pursuing before you spend real money.", icon: Lightbulb },
  { letter: "U", name: "Understand the Market", text: "Know your customers, your competitors and where you fit.", icon: Compass },
  { letter: "I", name: "Income and Investment", text: "Startup costs, pricing, break-even and cash flow you can trust.", icon: Calculator },
  { letter: "L", name: "Launch Strategy", text: "A clear 30-, 60- and 90-day plan with milestones.", icon: Rocket },
  { letter: "D", name: "Develop Systems", text: "Procedures, automation and tools so the business runs without you.", icon: Settings2 },
  { letter: "360", name: "Continuous Improvement", text: "Track KPIs, fix root causes and spot growth opportunities.", icon: TrendingUp },
];

const FEATURES = [
  { title: "AI Business Advisor", text: "Ask in plain English. Get answers from specialist advisors for strategy, finance, marketing, operations and more.", icon: Users },
  { title: "Readiness assessment", text: "A weighted 100-point rubric that shows what's strong, what's missing and what must be fixed first.", icon: ClipboardCheck },
  { title: "Financial Center", text: "Break-even, pricing, cash flow, loan and CAC calculators built on precise, tested math.", icon: BarChart3 },
  { title: "Business plan generator", text: "Editable plans formatted for lenders, investors or your own team.", icon: FileText },
  { title: "Action plans and KPIs", text: "Prioritized next steps, milestones and the numbers that matter for your stage.", icon: Target },
  { title: "Honest by design", text: "We never invent numbers. Missing information is flagged, and assumptions are labeled.", icon: ShieldCheck },
];

const PLANS = [
  { name: "Free", tagline: "Get clarity on your idea", features: ["Business profile and onboarding", "Starter action plan", "Core financial calculators", "Readiness snapshot"] },
  { name: "Professional", tagline: "Run and grow your business", features: ["Everything in Free", "AI Business Advisor", "Full readiness assessment with history", "Business plan generator with export"], highlight: true },
  { name: "Premium", tagline: "For serious growth and teams", features: ["Everything in Professional", "Advanced forecasting and scenarios", "Team members", "Priority support"] },
];

const FAQ = [
  { q: "Do I need business experience or AI knowledge?", a: "No. BUILD360 asks simple questions in plain English and explains every recommendation. You never have to write a prompt." },
  { q: "Will BUILD360 make up numbers about my business?", a: "No. If information is missing, BUILD360 tells you what it needs. Financial results come from tested calculators, not AI guesses." },
  { q: "Can BUILD360 guarantee my business will succeed?", a: "No tool can. BUILD360 helps you make better-informed decisions and spot risks early. For legal, tax or investment decisions, talk to a qualified professional." },
  { q: "What if I don't know some answers during setup?", a: "Skip them. You can fill them in later, and BUILD360 will show you which missing answers matter most." },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="bg-navy text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 lg:grid-cols-2 lg:py-28">
          <div className="space-y-6">
            <Badge variant="gold" className="bg-gold/20 text-gold">For entrepreneurs at every stage</Badge>
            <h1 className="text-4xl font-bold leading-tight tracking-tight md:text-5xl">
              Your Business. Your Vision. <span className="text-gold">Your AI Business Advisor.</span>
            </h1>
            <p className="max-w-xl text-lg text-white/80">
              BUILD360 helps entrepreneurs evaluate ideas, understand their finances, build business plans, improve
              operations and make informed business decisions.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild variant="gold" size="lg">
                <Link href="/register">Start Your Free Business Assessment</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="border-white/30 bg-transparent text-white hover:bg-white/10">
                <Link href="#features">Explore BUILD360</Link>
              </Button>
            </div>
            <p className="text-sm text-white/60">Free to start. No credit card required.</p>
          </div>
          <div className="text-foreground">
            <BreakEvenDemo />
          </div>
        </div>
      </section>

      {/* Stages */}
      <section className="border-b bg-card">
        <div className="mx-auto max-w-6xl px-4 py-10">
          <p className="mb-4 text-center text-sm font-medium text-muted-foreground">Built for wherever you are right now</p>
          <ul className="flex flex-wrap justify-center gap-2">
            {BUSINESS_STAGES.map((s) => (
              <li key={s.value}>
                <Badge className="px-3 py-1 text-sm">{s.label}</Badge>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Framework */}
      <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight">The BUILD360 method</h2>
          <p className="mt-3 text-muted-foreground">
            A structured path from idea to a business that runs and grows. BUILD360 tells you where you are and what
            to do next.
          </p>
        </div>
        <ol className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FRAMEWORK.map((f) => (
            <li key={f.letter}>
              <Card className="h-full">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 min-w-10 place-items-center rounded-lg bg-navy px-2 font-bold text-gold dark:bg-navy-2">
                      {f.letter}
                    </span>
                    <CardTitle>{f.name}</CardTitle>
                  </div>
                  <CardDescription className="pt-2">{f.text}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 bg-card py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">A strategist, analyst and operations manager in one place</h2>
            <p className="mt-3 text-muted-foreground">Everything you need to plan, launch, run and grow, in plain English.</p>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-xl border bg-background p-6">
                <f.icon className="size-6 text-gold" aria-hidden />
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight">Simple plans</h2>
          <p className="mt-3 text-muted-foreground">Start free. Upgrade when you&apos;re ready for the full advisor. Pricing is announced at launch.</p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {PLANS.map((p) => (
            <Card key={p.name} className={p.highlight ? "border-gold ring-2 ring-gold" : undefined}>
              <CardHeader>
                {p.highlight && <Badge variant="gold" className="w-fit">Most popular</Badge>}
                <CardTitle className="text-2xl">{p.name}</CardTitle>
                <CardDescription>{p.tagline}</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <span className="text-success" aria-hidden>✓</span>
                      {f}
                    </li>
                  ))}
                </ul>
                <Button asChild className="mt-6 w-full" variant={p.highlight ? "gold" : "outline"}>
                  <Link href="/register">{p.name === "Free" ? "Start free" : "Start free, upgrade later"}</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 bg-card py-20">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="text-center text-3xl font-bold tracking-tight">Frequently asked questions</h2>
          <div className="mt-10 space-y-3">
            {FAQ.map((f) => (
              <details key={f.q} className="group rounded-lg border bg-background p-4">
                <summary className="cursor-pointer list-none font-medium">
                  <span className="mr-2 inline-block text-gold transition-transform group-open:rotate-90">›</span>
                  {f.q}
                </summary>
                <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-navy py-16 text-center text-white">
        <div className="mx-auto max-w-2xl space-y-5 px-4">
          <h2 className="text-3xl font-bold">Find out where your business stands today</h2>
          <p className="text-white/75">Answer a few questions and get your personalized dashboard and action plan.</p>
          <Button asChild variant="gold" size="lg">
            <Link href="/register">Start Your Free Business Assessment</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
