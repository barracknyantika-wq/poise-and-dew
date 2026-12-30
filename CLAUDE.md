# Poise and Dew

An Android beauty planner app for women (the member app) plus a web dashboard for the owner (the admin app). Client: Paula. Built by Barrack and Edna Wambui.
Read docs/BUILD_PLAN.md for the schedule and tasks, docs/PROMPTS.md for how each phase is run, docs/PROGRESS.md for the current state, docs/DECISIONS.md for locked product decisions, docs/DATA_MODEL.md for the planned tables and their RLS rules, docs/COMPLIANCE.md for store policy requirements, and docs/prototype-analysis/ for what the client's prototype does.

## What the product is
A personal beauty planner: a monthly calendar of salon visits and routines, daily checklists, reminders that arrive even when the app is closed, a skin, hair and nails survey that drives personal routine suggestions, and a paid membership (Essential free, Member, Pro) paid by M-Pesa or card through Paystack. Paid members also get Circles (a text feed with replies and reactions, posted under a nickname) and Beauty Trivia (part free, part paid).

## Locked decisions
- Reuse the prototype's React UI (React 19, TypeScript, Vite, Tailwind 4, motion). The prototype lives in /prototype and is read only.
- Backend is Supabase Pro in the Cape Town region: Postgres, Auth, Row Level Security, Edge Functions (TypeScript on Deno), pg_cron. Replace Firebase Auth and Firestore. Firebase is used only for FCM push.
- Android through Capacitor. Android builds run in GitHub Actions. Do not assume Android Studio is installed locally.
- Package manager is npm with workspaces. The work laptop has no admin rights, so do not rely on global installs.
- Payments: Paystack only (M-Pesa and cards). Webhooks are signature verified and idempotent.
- The admin dashboard is a separate React app in apps/admin, deployed to Cloudflare Pages.
- English at launch. Keep the i18n structure so languages can be added later.
- Web layer updates to testers can go through Capgo OTA, the same setup used in Kengele.
- In scope since 24 Dec 2026 (client scope change): Circles (members section: feed, replies, reactions) and Beauty Trivia. See docs/DECISIONS.md for their rules.
- Out of scope, do not build: salon booking with time slots, beauty team, share-as-picture, AI Insights, PayPal, iOS, languages other than English. Also not in Circles v1: direct messages, images or other media.

## Repo layout
apps/member (Capacitor app), apps/admin, packages/shared (types, rules engine, constants), packages/ui, supabase/ (migrations, functions, seed), docs/, prototype/ (read only).

## Brand and design
Source of truth is docs/design (the PDF and the canvas link). Tokens: background #FBF1EE, burgundy #7C3A4E, deep plum text #3B2230, rose #F1DDD9, pale rose #F6E4E6, sage #6F8A66, gold #B98A4E, muted #6E5560, border #EBD8D6. Headings Cormorant Garamond 600, body Inter. Bottom navigation: Today, Calendar, Routines, Reminders, Me, using the client's own icon files for Calendar, Routines and Reminders, a dewdrop for Today and a bust for Me. The dewdrop is the brand motif: daily progress, the week streak and the loading screen.

## Rules that must not be broken
1. Every table has RLS on. A member can read and write only their own rows. Write RLS tests for every table.
2. The Supabase service role key and the Paystack secret key never reach a client bundle. They live only in Edge Function secrets.
3. Payment confirmation happens only in the webhook, after signature verification, and is idempotent by payment reference.
4. Health answers are optional, need explicit consent, and are never shared or sent to third parties. Circles never expose them.
5. No secrets in git. Use .env.local and keep .env.example current.
6. Never edit /prototype.
7. Free plan limits and paid-only features (Circles, paid Trivia) are enforced on the server, not only in the UI.
8. The welcome survey's questions, order and copy are the client's content. Never rewrite them; only the step counter is fixed.
9. User generated content follows docs/COMPLIANCE.md: reporting, blocking, moderation and community rules ship with Circles.

## Working agreements
- For any task that touches more than one file, start in plan mode and show the plan first.
- Work in small steps. Commit after each working step with a clear message. Run typecheck, lint and tests before every commit.
- Ask before adding a dependency, and say why.
- I use Windows with PowerShell. Give commands one step at a time and tell me what output to paste back.
- Keep docs/PROGRESS.md current: Done, In progress, Next, Decisions, Open questions.
- Finish every task with: what changed, how to test it on the phone, and what is next.
- Keep user text short and warm. No emojis in the UI.

## Git
Account barracknyantika-wq. Commit email barracknyantika@gmail.com. Branches: main (stable) and feature/name. Merge by pull request when CI is green.

## Commands
Run from the repo root in PowerShell. No global installs needed.
- Install: `npm install`
- Dev member app: `npm run dev:member` (http://localhost:5173)
- Dev admin app: `npm run dev:admin` (http://localhost:5174)
- Typecheck: `npm run typecheck`
- Lint: `npm run lint` (format: `npm run format`, check only: `npm run format:check`)
- Test: `npm test` (all projects). Local RLS check only: `npm run db:test:local` (PGlite, no Docker)
- Everything CI runs in the checks job: `npm run check`
- RLS tests on real Supabase (source of truth): `npm run db:test`, runs in the CI database job (needs Docker, so not on this laptop)
- DB migrate: `npx supabase db push --remote --dry-run`, then `npx supabase db push --remote --yes` (linked project; see docs/SUPABASE_SETUP.md). Regenerate types: `npm run db:types:local`
- Build debug APK and release AAB: GitHub Actions workflow Android (`.github/workflows/android.yml`); download from the run's artifacts. Setup in docs/ANDROID_BUILD.md. Locally `npm run android:sync` then `npm run android:build` needs JDK 21.
- Screenshots and motion captures: `npm run capture` (local Chrome + ffmpeg, writes docs/design/built)
