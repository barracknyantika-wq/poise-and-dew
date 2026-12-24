# Progress

Last updated: 24 Dec 2026

## Done

- Phase 0 (0.1 scaffold, 0.2 docs, 0.3 .env.example). `npm run check` is green locally.
  - npm workspaces: `apps/member`, `apps/admin`, `packages/shared`, `packages/ui`. TypeScript strict, ESLint, Prettier, Vitest.
  - `apps/member`: the prototype's in-scope UI (welcome intake, calendar, add appointment, routines, reminders) with Firebase removed. Runs on local in-memory state. What each Firebase call did is in `docs/firebase-removal-notes.md`.
  - `apps/admin`: placeholder screen in the brand palette.
  - `packages/ui`: tokens from CLAUDE.md as Tailwind theme values, Inter and Cormorant Garamond bundled (Latin only).
  - `packages/shared`: Africa/Nairobi date and time helpers with tests.
  - `supabase`: `admin_users` + `is_admin()` + RLS. pgTAP test (CI, source of truth) and PGlite mirror (local).
  - Capacitor Android project, `ke.co.poiseanddew.app`, splash background `#FBF1EE`. Debug APK build configured for CI.
  - CI workflow written (checks, database, android). First run when the GitHub remote is added in Phase 2.
  - Docs: CLAUDE.md (Commands filled in), BUILD_PLAN, PROMPTS, PROGRESS, design PDF, prototype analysis.

## In progress

- Nothing. Waiting on the Phase 1 decisions below.

## Next

- Phase 1.1: tokens applied to the UI, the five tab bottom navigation, static shells for the eight designed screens.

## Decisions

- Stack: Capacitor Android + Supabase (Cape Town). Admin is a separate app in apps/admin.
- npm workspaces. No global installs (managed laptop, no admin rights).
- `prototype/` is git-ignored and read only on disk: it holds the Firebase config and the owner's email. Never copy either into new code.
- Payments: Paystack only (M-Pesa and card), confirmed only in a signature verified, idempotent webhook.
- Currency KES. Time zone Africa/Nairobi for display; timestamps stored in UTC.
- Login: Google and email. English at launch, i18n structure kept.
- Admins are identified by the `admin_users` table and RLS, never by an email in code.
- RLS tests: PGlite in Vitest is the fast local check; the pgTAP run in the CI database job is the source of truth.
- Debug APK: built only in CI (no JDK on this laptop).
- TypeScript 6.0 (not the prototype's 7): typescript-eslint supports up to 6.0.
- Node 24 in CI (`.nvmrc`): Capacitor CLI 9 requires it. Local dev, tests and builds also work on Node 22; only `cap` commands need 24.

## Known debt

- Ported prototype components still use the prototype's inline colours and top navigation. Task 1.1 replaces them.
- `react-hooks/set-state-in-effect` is a warning (not an error) in four ported components until they are rewritten in tasks 1.1 and 3.3 to 3.6.
- Reminders, the intake draft and custom tabs still use browser Notification and localStorage, as in the prototype, until tasks 3.x and 4.1.
- The intake still says "Question {step} of 6". Fixed with the survey in task 3.1.

## Open questions (before Phase 1)

1. Survey numbering: "Step n of 7" counting Welcome, with the Ready screen unnumbered, as in the PDF?
2. Quiet hours: is a 1 hour visit reminder that falls in quiet hours sent anyway, or held until they end?
3. Me time: what does a me time entry contain, and does it get reminders?
4. Routines: do Morning, Evening and Weekly replace the prototype's custom tabs?
5. Streak: does a day count only when every step due that day is ticked?
6. Every other day: a strict 48 hour interval from the start date, or the prototype's odd days of the month?
7. Plans: monthly only, or annual too? What are the Member and Pro limits (Essential is 6 products, 4 visits a month)?
8. M-Pesa renewal: how many days before expiry is the reminder sent, and how long is the grace period?
9. Rebooking nudges: will Paula give the interval per service type, or should we propose them?
10. Assets: when will the Calendar, Routines and Reminders icon PNGs and `SplashScreen.tsx` arrive in docs/design?
