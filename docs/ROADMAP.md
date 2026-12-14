# BUILD360 build plan

The master spec is large, so BUILD360 is built in phases. Each phase ships something usable on its own.

## Phase 1: Foundation (this PR)

- Next.js 16 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui-style components, light and dark mode
- Brand palette from the spec (navy, gold) and WCAG-minded basics: skip link, labels on every input, visible focus, reduced motion
- Supabase Auth: email and password, email verification, Google sign-in, password reset
- Database schema with Row Level Security: profiles (roles), businesses, team members, tasks, saved scenarios, assessments, activity log
- Marketing homepage with a live break-even demo, pricing tiers (no prices yet), FAQ, legal page placeholders and the AI and financial disclaimer
- Adaptive onboarding wizard (questions change by business stage; every non-essential step can be skipped)
- Deterministic starter action plan generated from onboarding answers (no AI yet)
- Dashboard shell with all 17 modules one click away, plus the Overview page with empty states instead of invented numbers
- Financial Center: break-even, pricing and markup, profit and margin, startup costs, cash flow forecast with chart, scenario comparison, CAC and lifetime value, loan payment
- Calculation library using decimal math, with 38 unit tests

## CRM track (GoHighLevel replacement)

Built in alongside the phases so BUILD360 can replace a paid CRM.

- **Step 1, CRM core (done):** contacts with tags, status and lead source; a notes and activity timeline; follow-up tasks with due dates; a drag-and-drop deal pipeline with won/lost tracking; CSV import that reads GoHighLevel exports and skips duplicate emails.
- **Step 2, lead capture and follow-up:** embeddable lead forms that create a contact and a deal; automatic email follow-up sequences (needs an email sending service and a verified domain); unsubscribe handling.
- **Step 3, later:** SMS (paid per message), booking calendar, more pipelines and custom stages, agency sub-accounts.

## Phase 2: Assessment, tasks and KPIs

- Weighted 100-point readiness assessment (spec section 10), with Unknown for unassessed categories, confidence, evidence completeness, decision gates and history
- Project Management: editable tasks, milestones, due dates, 30/60/90-day plans
- Goals and KPIs module, saved calculator runs, Account Settings (profile, data export, account deletion)

## Phase 3: AI Business Advisor

- Provider-independent AI layer (admin can switch providers), keys server-side only
- Specialist instruction modules (Executive, Financial, Marketing, Operations, Project, Risk, Leadership, Technology, QA) with intent routing
- Structured outputs validated against schemas; numbers always come from the calculator library
- Facts vs assumptions, missing-information prompts, approval before saving data

## Phase 4: Plans, research and documents

- Business plan generator (20 sections), per-section regenerate, version history, PDF and Word export, share links
- Market research with cited sources (SWOT, PESTLE, competitors)
- Business Documents library (Supabase Storage)

## Phase 5: Operations modules and polish

- Marketing, Operations, Risk and Compliance, Leadership, Technology, Quality Assurance, Resource Center
- Remaining marketing pages (Features, Industries, Resources, About, Contact)

## Phase 6: Billing and launch

- Stripe subscriptions (Free, Professional, Premium) with server-side plan enforcement and webhooks
- Email (Resend), error monitoring (Sentry), analytics (PostHog), admin roles
- Attorney-reviewed legal pages, accessibility audit, Vercel production deploy

## Open questions

- The spec was cut off in section 12 (Financial forecasting, "Provide visual charts"). Later sections may add requirements.
- Subscription prices are not in the spec, so the pricing section shows tiers without prices.
