"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import {
  BUSINESS_OBJECTIVES,
  BUSINESS_STAGES,
  INDUSTRIES,
  LEGAL_STRUCTURES,
  RISK_TOLERANCE,
  isPreRevenue,
  type BusinessStage,
} from "@/lib/business/constants";
import { saveBusinessProfile } from "./actions";

type Values = Record<string, string | string[]>;

const CURRENCIES = ["USD", "CAD", "GBP", "EUR", "AUD", "NZD", "JMD", "MXN", "NGN", "ZAR", "INR"];

function toValues(initial?: Record<string, unknown>): Values {
  const v: Values = { currency: "USD", objectives: [] };
  if (!initial) return v;
  for (const [k, val] of Object.entries(initial)) {
    if (val === null || val === undefined) continue;
    v[k] = Array.isArray(val) ? (val as string[]) : String(val);
  }
  return v;
}

interface Step {
  id: string;
  title: string;
  description: string;
  required?: boolean;
}

export function OnboardingWizard({ initial, firstName }: { initial?: Record<string, unknown>; firstName?: string }) {
  const [values, setValues] = useState<Values>(() => toValues(initial));
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const stage = values.stage as BusinessStage | undefined;
  const preRevenue = isPreRevenue(stage);

  // Questions adapt to earlier answers: money questions depend on the stage.
  const steps: Step[] = useMemo(
    () => [
      { id: "basics", title: "Tell us about your business", description: "A working name is fine. You can change anything later.", required: true },
      { id: "stage", title: "Where are you right now?", description: "This shapes your dashboard and the advice you get.", required: true },
      { id: "offer", title: "What you sell and who buys it", description: "Plain language is perfect." },
      {
        id: "money",
        title: preRevenue ? "Your startup budget" : "Your monthly numbers",
        description: preRevenue
          ? "Roughly how much can you invest to get started? Skip if you're not sure yet."
          : "Use last month or a typical month. Rough numbers are fine. Leave blank anything you don't know. We never guess.",
      },
      { id: "goals", title: "What do you want from the business?", description: "Pick everything that applies." },
      { id: "owner", title: "About you", description: "So recommendations fit your time, skills and comfort with risk." },
    ],
    [preRevenue],
  );

  const step = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;

  const set = (name: string, value: string | string[]) => setValues((v) => ({ ...v, [name]: value }));
  const str = (name: string) => (typeof values[name] === "string" ? (values[name] as string) : "");

  function canContinue() {
    if (step.id === "basics") return str("name").trim().length > 0;
    if (step.id === "stage") return Boolean(stage);
    return true;
  }

  function submit() {
    setError(null);
    const payload: Record<string, unknown> = { ...values };
    // Pre-revenue businesses don't report operating numbers; established ones don't need a startup budget.
    if (preRevenue) {
      delete payload.monthly_revenue;
      delete payload.monthly_cogs;
      delete payload.monthly_operating_expenses;
    }
    for (const k of ["id", "owner_id", "created_at", "updated_at", "onboarding_completed_at", "cash_on_hand"]) delete payload[k];
    startTransition(async () => {
      const result = await saveBusinessProfile(payload);
      if (result?.error) {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
      }
    });
  }

  function next() {
    if (isLast) submit();
    else setStepIndex((i) => i + 1);
  }

  const field = (name: string, label: string, node: React.ReactNode, hint?: string) => (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      {node}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {fieldErrors[name] && <p className="text-xs text-destructive">{fieldErrors[name]}</p>}
    </div>
  );

  const text = (name: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Input id={name} value={str(name)} onChange={(e) => set(name, e.target.value)} aria-invalid={Boolean(fieldErrors[name])} {...props} />
  );
  const area = (name: string, placeholder?: string) => (
    <Textarea id={name} value={str(name)} placeholder={placeholder} onChange={(e) => set(name, e.target.value)} />
  );
  const money = (name: string) => text(name, { inputMode: "decimal", placeholder: "Leave blank if unknown" });

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">
          {firstName ? `Welcome, ${firstName}. ` : ""}Step {stepIndex + 1} of {steps.length}
        </p>
        <div className="mt-2 flex gap-1.5" aria-hidden>
          {steps.map((s, i) => (
            <span key={s.id} className={cn("h-0.5 flex-1", i <= stepIndex ? "bg-foreground" : "bg-border")} />
          ))}
        </div>
      </div>

      <Card className="border-rule">
        <CardHeader className="p-8">
          <CardTitle className="display text-4xl font-normal">{step.title}</CardTitle>
          <CardDescription>{step.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 p-8 pt-0">
          {step.id === "basics" && (
            <>
              {field("name", "Business name *", text("name", { placeholder: "e.g. Southside Tire & Wheel", required: true }))}
              {field(
                "industry",
                "Industry",
                <Select id="industry" value={str("industry")} onChange={(e) => set("industry", e.target.value)}>
                  <option value="">Choose one (optional)</option>
                  {INDUSTRIES.map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </Select>,
              )}
              {field("description", "Describe the business in a sentence or two", area("description", "What do you do, and what makes it different?"))}
              <div className="grid gap-4 sm:grid-cols-3">
                {field("country", "Country", text("country", { autoComplete: "country-name" }))}
                {field("region", "State / region", text("region", { autoComplete: "address-level1" }))}
                {field("city", "City", text("city", { autoComplete: "address-level2" }))}
              </div>
            </>
          )}

          {step.id === "stage" && (
            <>
              <fieldset className="space-y-2">
                <legend className="sr-only">Business stage</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {BUSINESS_STAGES.map((s) => (
                    <label
                      key={s.value}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 border border-border p-3.5 text-[15px] hover:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                        stage === s.value && "border-rule bg-card",
                      )}
                    >
                      <input type="radio" name="stage" value={s.value} checked={stage === s.value} onChange={() => set("stage", s.value)} className="sr-only" />
                      <span className={cn("grid size-5 place-items-center rounded-full border border-input", stage === s.value && "border-primary bg-primary text-primary-foreground")}>
                        {stage === s.value && <Check className="size-3" />}
                      </span>
                      {s.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              {stage && !preRevenue && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {field(
                    "legal_structure",
                    "Business structure",
                    <Select id="legal_structure" value={str("legal_structure")} onChange={(e) => set("legal_structure", e.target.value)}>
                      <option value="">Not sure</option>
                      {LEGAL_STRUCTURES.map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </Select>,
                  )}
                  {field("employee_count", "Number of employees", text("employee_count", { inputMode: "numeric", placeholder: "0 if just you" }))}
                </div>
              )}
            </>
          )}

          {step.id === "offer" && (
            <>
              {field("products_services", "Products and services", area("products_services", "e.g. New and used tires, wheel alignment, mobile tire repair"))}
              {field("target_customers", "Target customers", area("target_customers", "e.g. Commuters and rideshare drivers within 10 miles"))}
            </>
          )}

          {step.id === "money" && (
            <>
              {field(
                "currency",
                "Currency",
                <Select id="currency" value={str("currency")} onChange={(e) => set("currency", e.target.value)}>
                  {CURRENCIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>,
              )}
              {preRevenue ? (
                field("startup_budget", "Startup budget", money("startup_budget"), "Cash you can put in, including savings and any loans you already have.")
              ) : (
                <div className="grid gap-4 sm:grid-cols-3">
                  {field("monthly_revenue", "Monthly revenue", money("monthly_revenue"))}
                  {field("monthly_cogs", "Cost of goods sold", money("monthly_cogs"), "Direct cost of what you sold.")}
                  {field("monthly_operating_expenses", "Operating expenses", money("monthly_operating_expenses"), "Rent, payroll, software, etc.")}
                </div>
              )}
            </>
          )}

          {step.id === "goals" && (
            <>
              <fieldset>
                <legend className="sr-only">Business objectives</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {BUSINESS_OBJECTIVES.map((o) => {
                    const selected = (values.objectives as string[]).includes(o.value);
                    return (
                      <label key={o.value} className={cn("flex cursor-pointer items-center gap-3 border border-border p-3.5 text-[15px] hover:bg-muted", selected && "border-rule bg-card")}>
                        <input
                          type="checkbox"
                          className="size-4 accent-[var(--gold)]"
                          checked={selected}
                          onChange={() =>
                            set("objectives", selected ? (values.objectives as string[]).filter((x) => x !== o.value) : [...(values.objectives as string[]), o.value])
                          }
                        />
                        {o.label}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              {field("challenges", "Biggest challenges right now", area("challenges", "What's keeping you up at night?"))}
            </>
          )}

          {step.id === "owner" && (
            <>
              {field("owner_experience", "Your experience", area("owner_experience", "e.g. 8 years as a mechanic, never run a business"))}
              {field("available_resources", "Resources you already have", area("available_resources", "e.g. Truck, tools, a small garage, a partner who does bookkeeping"))}
              <div className="grid gap-4 sm:grid-cols-2">
                {field("weekly_hours", "Hours per week you can work on it", text("weekly_hours", { inputMode: "numeric" }))}
                {field(
                  "desired_involvement",
                  "How involved do you want to be?",
                  <Select id="desired_involvement" value={str("desired_involvement")} onChange={(e) => set("desired_involvement", e.target.value)}>
                    <option value="">Choose one (optional)</option>
                    <option>Hands-on every day</option>
                    <option>Part-time manager</option>
                    <option>Mostly hands-off owner</option>
                  </Select>,
                )}
              </div>
              {field(
                "risk_tolerance",
                "Risk tolerance",
                <Select id="risk_tolerance" value={str("risk_tolerance")} onChange={(e) => set("risk_tolerance", e.target.value)}>
                  <option value="">Choose one (optional)</option>
                  {RISK_TOLERANCE.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </Select>,
              )}
            </>
          )}

          {error && <Alert tone="error">{error}</Alert>}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" onClick={() => setStepIndex((i) => i - 1)} disabled={stepIndex === 0 || pending}>
          <ArrowLeft /> Back
        </Button>
        <div className="flex gap-2">
          {!step.required && !isLast && (
            <Button variant="outline" onClick={() => setStepIndex((i) => i + 1)} disabled={pending}>
              Skip for now
            </Button>
          )}
          <Button variant="gold" onClick={next} disabled={!canContinue() || pending} aria-busy={pending}>
            {isLast ? (pending ? "Building your dashboard…" : "Build my dashboard") : "Continue"}
            {!isLast && <ArrowRight />}
          </Button>
        </div>
      </div>
    </div>
  );
}
