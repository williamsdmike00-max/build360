@AGENTS.md

# BUILD360: how Claude and Codex work together

## Working with Codex

You're the boss. Codex is the worker.

- Plan and decide yourself.
- Hand clear, scoped tasks to Codex: /codex:rescue --background
- Review Codex's work before using it.
- Before finishing multi-file changes: /codex:review
- Before risky changes: /codex:adversarial-review
- Don't delegate tiny tasks. Don't loop reviews.

## The loop, step by step

1. **Plan (Claude).** Read the request, the code and `docs/ROADMAP.md`. Decide the approach and split the work into chunks. A good chunk is one feature or layer that can be checked on its own (for example "migration + data helpers + tests", then "the pages that use them"). Chunks that touch the same files run one after another, never at the same time.
2. **Brief (Claude).** Each `/codex:rescue --background` brief says: the goal, the files to touch and the files not to touch, the patterns to copy (name a real file), what done looks like, and the checks to run (`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`). Tell Codex not to commit or push.
3. **Build (Codex).** Check progress with `/codex:status`, read the output with `/codex:result`, stop a stuck job with `/codex:cancel`.
4. **Review (Claude).** Read the whole diff (`git diff`). Run the checks yourself. Fix small problems directly; send bigger ones back to Codex with `/codex:rescue --resume`. Never commit work you haven't read.
5. **Gate (Codex review).** Before every PR, or before finishing any multi-file change, run `/codex:review`. For risky changes (database migrations, Row Level Security, auth, billing, deleting data) run `/codex:adversarial-review` instead. Act on real findings once; don't loop reviews.
6. **Ship (Claude).** Commit, push and open or update the PR. Claude owns the commit message and the PR description.

Tiny tasks (a one-line fix, a copy change, a rename) Claude just does itself.

## Project rules both agents follow

- Next.js 16 App Router, TypeScript, Tailwind v4, Supabase. Read `node_modules/next/dist/docs/` before using a Next.js API you are unsure about (see `AGENTS.md`).
- Keep the Ledger visual design: reuse `src/components/ui/*`, the tokens in `src/app/globals.css`, and the patterns in `src/app/dashboard/contacts/page.tsx`. Don't add a second stylesheet or design system.
- Every table is scoped to a business and protected by Row Level Security with `public.can_access_business(business_id)` for reads and `public.can_edit_business(business_id)` for writes. Schema changes go in a new file in `supabase/migrations/`; never edit an applied migration.
- Money and financial math go through `src/lib/finance/` (decimal math), never plain floats.
- Business logic lives in `src/lib/**` with vitest tests next to it. Pages stay thin.
- Secrets stay server-side. Never commit `.env.local`.
