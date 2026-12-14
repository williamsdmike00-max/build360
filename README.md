# BUILD360

AI-powered business development and management platform for entrepreneurs. See [docs/ROADMAP.md](docs/ROADMAP.md) for the phased build plan.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui components · Supabase (Auth + Postgres) · Recharts · decimal.js · Vitest

## Run it locally (about 10 minutes)

1. **Install:** `npm install`
2. **Create a Supabase project** at [supabase.com](https://supabase.com) (free tier is fine).
3. **Create the database tables:** in Supabase, open **SQL Editor**, paste the contents of
   `supabase/migrations/20261213000000_initial_schema.sql` and click **Run**.
   (Or, with the Supabase CLI: `supabase link` then `supabase db push`.)
4. **Add your keys:** `cp .env.example .env.local`, then paste your Project URL and publishable key
   from Supabase → Project Settings → API.
5. **Set auth redirect URLs:** Supabase → Authentication → URL Configuration:
   - Site URL: `http://localhost:3000` (your real domain in production)
   - Redirect URLs: `http://localhost:3000/auth/callback` (and `https://YOUR-DOMAIN/auth/callback`)
6. **Optional, Google sign-in:** Supabase → Authentication → Providers → Google. Add a Google OAuth client ID and secret.
7. **Start:** `npm run dev` and open http://localhost:3000

The marketing site works without Supabase keys. Sign-in and the dashboard need them.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm test` | Run the unit tests (financial calculators, onboarding rules) |
| `npm run lint` | ESLint |
| `npm run build` | Production build |

## Deploy to Vercel

Import the repo in Vercel, add the three variables from `.env.example` (with `NEXT_PUBLIC_SITE_URL` set to your domain), and add your Vercel domain to the Supabase redirect URLs.

## Project layout

```
src/
  app/
    (marketing)/       Homepage and legal pages
    (auth)/            Login, register, password reset + server actions
    auth/callback/     Email verification and OAuth handler
    onboarding/        Adaptive setup wizard
    dashboard/         App shell, Overview, Financial Center, module pages
  lib/
    finance/           Deterministic calculators (decimal math) + tests
    business/          Stages, objectives, profile validation, starter action plan
    supabase/          Server, browser and proxy clients
    auth.ts            Data access layer: current user, plan gates
  proxy.ts             Session refresh and protected-route redirect
supabase/migrations/   Database schema and Row Level Security
```

## Rules this codebase follows

- Money math uses `decimal.js`, never JavaScript floats. Every calculator returns a result or a clear error (missing input, divide by zero, negative contribution margin).
- Unknown numbers stay `null` and show an empty state. The app never invents metrics.
- Access is enforced on the server and in Postgres Row Level Security. Users cannot change their own role or plan.
- No secrets in client code. Only the Supabase publishable key is public.
