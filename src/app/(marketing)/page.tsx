import Link from "next/link";
import { BreakEvenDemo } from "@/components/marketing/break-even-demo";
import { BUSINESS_STAGES } from "@/lib/business/constants";

const METHOD = [
  { key: "B", name: "Business validation", text: "Find out if the idea is worth pursuing before you spend real money." },
  { key: "U", name: "Understand the market", text: "Who buys, who you're up against, and where you fit." },
  { key: "I", name: "Income and investment", text: "Startup costs, pricing, break-even and cash flow you can check." },
  { key: "L", name: "Launch strategy", text: "A 30-, 60- and 90-day plan with milestones you can hit." },
  { key: "D", name: "Develop systems", text: "Procedures and tools so the business runs without you in every room." },
  { key: "360", name: "Continuous improvement", text: "Watch the few numbers that matter and fix the root cause first." },
];

const TOOLS = [
  { name: "AI Business Advisor", text: "Ask in plain English. Strategy, finance, marketing and operations specialists answer together." },
  { name: "Readiness assessment", text: "A weighted 100-point review. Unknowns stay unknown, and serious risks can't be outscored." },
  { name: "Financial Center", text: "Break-even, pricing, cash flow, loans and customer economics on tested decimal math." },
  { name: "Business plan", text: "Editable plans laid out for a lender, an investor or your own team." },
  { name: "Action plan and KPIs", text: "Prioritized next steps and the handful of numbers worth watching at your stage." },
];

const PLANS = [
  { name: "Free", note: "Get clear on the idea" },
  { name: "Professional", note: "Run and grow the business" },
  { name: "Premium", note: "Serious growth and teams" },
];

const PLAN_ROWS: [string, boolean, boolean, boolean][] = [
  ["Business profile and starter action plan", true, true, true],
  ["Financial calculators", true, true, true],
  ["AI Business Advisor", false, true, true],
  ["Full readiness assessment with history", false, true, true],
  ["Business plan with PDF and Word export", false, true, true],
  ["Advanced forecasting and scenarios", false, false, true],
  ["Team members", false, false, true],
];

const QUESTIONS = [
  { q: "Do I need business experience or AI know-how?", a: "No. BUILD360 asks simple questions and explains every recommendation. You never write a prompt." },
  { q: "Will it make up numbers about my business?", a: "No. Missing information is flagged and you're asked for it. Every financial figure comes from a calculator with the formula shown." },
  { q: "Can it guarantee my business will succeed?", a: "Nothing can. It helps you decide with better information and spot risks early. For legal, tax or investment decisions, talk to a licensed professional." },
  { q: "What if I don't know an answer during setup?", a: "Skip it. You can add it later, and BUILD360 shows which missing answers matter most." },
];

function Section({ id, kicker, title, children }: { id?: string; kicker: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-8 border-t border-rule py-20">
      <div className="grid gap-10 md:grid-cols-[1fr_2fr]">
        <div>
          <p className="kicker mb-4">{kicker}</p>
          <h2 className="display text-4xl leading-[1.05] md:text-5xl">{title}</h2>
        </div>
        <div>{children}</div>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="mx-auto max-w-[1240px] px-6 md:px-14">
      {/* Hero */}
      <section className="grid gap-14 py-16 md:py-24 lg:grid-cols-[7fr_5fr] lg:gap-16">
        <div>
          <p className="kicker mb-7">An advisor for business owners</p>
          <h1 className="display text-[3.4rem] leading-[0.98] sm:text-7xl lg:text-[5.25rem]">
            Your business.
            <br />
            Your vision.
            <br />
            <em className="text-gold">Your AI business advisor.</em>
          </h1>
          <p className="mt-8 max-w-[34rem] text-lg leading-relaxed text-foreground/80 md:text-[19px]">
            BUILD360 helps entrepreneurs evaluate ideas, understand their finances, build business plans, improve
            operations and make informed business decisions.
          </p>
          <div className="mt-10 flex flex-col gap-5 sm:flex-row sm:items-center">
            <Link href="/register" className="bg-primary px-7 py-4 text-center font-medium text-primary-foreground hover:bg-primary/85">
              Start Your Free Business Assessment →
            </Link>
            <Link href="#method" className="underline decoration-1 underline-offset-[6px] hover:decoration-2">
              Explore BUILD360
            </Link>
          </div>
          <p className="mt-5 text-sm text-muted-foreground">Free to start. No credit card.</p>
        </div>
        <div className="lg:self-end">
          <BreakEvenDemo />
        </div>
      </section>

      {/* Stages */}
      <section className="border-t border-rule py-8">
        <p className="kicker mb-3">Built for wherever you are</p>
        <p className="max-w-5xl font-display text-xl leading-relaxed text-foreground/85 md:text-2xl">
          {BUSINESS_STAGES.map((s, i) => (
            <span key={s.value}>
              {s.label}
              {i < BUSINESS_STAGES.length - 1 && <span className="mx-3 text-gold">/</span>}
            </span>
          ))}
        </p>
      </section>

      <Section id="method" kicker="The method" title="Six stages, one honest picture of your business.">
        <ol className="grid border-t border-border sm:grid-cols-2">
          {METHOD.map((m, i) => (
            <li key={m.key} className={`border-b border-border py-7 sm:pr-8 ${i % 2 === 1 ? "sm:border-l sm:pl-8" : ""}`}>
              <p className="font-mono text-xs text-gold">
                {String(i + 1).padStart(2, "0")} · {m.key}
              </p>
              <h3 className="mt-3 font-display text-2xl font-semibold tracking-[-0.01em]">{m.name}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{m.text}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="tools" kicker="What's inside" title="A strategist, an analyst and an operations manager.">
        <dl className="border-t border-border">
          {TOOLS.map((t) => (
            <div key={t.name} className="grid gap-2 border-b border-border py-6 md:grid-cols-[14rem_1fr] md:gap-8">
              <dt className="font-display text-xl font-semibold">{t.name}</dt>
              <dd className="leading-relaxed text-muted-foreground">{t.text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 max-w-xl border-l-2 border-gold pl-5 text-foreground/80">
          We never invent numbers. When something is missing, BUILD360 says so and asks. Assumptions are labeled as
          assumptions.
        </p>
      </Section>

      <Section id="pricing" kicker="Plans" title="Start free. Upgrade when the advisor earns it.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left">
            <caption className="sr-only">Plan comparison</caption>
            <thead>
              <tr className="border-y border-rule">
                <th scope="col" className="py-4 pr-4 font-normal">
                  <span className="kicker">Pricing announced at launch</span>
                </th>
                {PLANS.map((p) => (
                  <th key={p.name} scope="col" className="px-4 py-4 align-bottom font-normal">
                    <span className="block font-display text-xl font-semibold">{p.name}</span>
                    <span className="text-xs text-muted-foreground">{p.note}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PLAN_ROWS.map(([feature, ...included]) => (
                <tr key={feature} className="border-b border-border">
                  <th scope="row" className="py-3.5 pr-4 text-[15px] font-normal">{feature}</th>
                  {included.map((yes, i) => (
                    <td key={i} className="px-4 py-3.5 font-mono text-sm">
                      {yes ? <span aria-label="Included">●</span> : <span className="text-muted-foreground/50" aria-label="Not included">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Link href="/register" className="mt-8 inline-block bg-primary px-6 py-3.5 font-medium text-primary-foreground hover:bg-primary/85">
          Start free →
        </Link>
      </Section>

      <Section id="questions" kicker="Questions" title="What owners ask first.">
        <div className="border-t border-border">
          {QUESTIONS.map((f) => (
            <details key={f.q} className="group border-b border-border py-5">
              <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 font-display text-xl">
                {f.q}
                <span className="font-mono text-base text-gold transition-transform group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </Section>

      {/* Closing */}
      <section className="border-t border-rule py-24 text-center">
        <h2 className="display mx-auto max-w-3xl text-5xl leading-[1.02] md:text-6xl">
          Find out where your business <em className="text-gold">really</em> stands.
        </h2>
        <p className="mx-auto mt-6 max-w-lg text-muted-foreground">A few plain questions. A dashboard and action plan built from your answers.</p>
        <Link href="/register" className="mt-10 inline-block bg-primary px-8 py-4 font-medium text-primary-foreground hover:bg-primary/85">
          Start Your Free Business Assessment →
        </Link>
      </section>
    </div>
  );
}
