# Progress

Last updated: 24 Dec 2026

## Done
- Phase 0 kickoff: prototype analysis reviewed, Phase 0 plan agreed.
- Repo created (`Downloads/poise-and-dew`), git initialised with the identity from CLAUDE.md.
- Prototype copied to `prototype/` (read only on disk, git-ignored, never committed).
- Docs in place: CLAUDE.md, docs/BUILD_PLAN.md, docs/PROMPTS.md, docs/prototype-analysis, docs/design.

## In progress
- Phase 0 (0.1 scaffold, 0.2 docs, 0.3 .env.example).

## Next
- Phase 1.1: tokens, fonts, app shell with the five tab bottom navigation, static shells for the eight designed screens.

## Decisions
- Stack: Capacitor Android + Supabase (Cape Town). Admin is a separate app in apps/admin.
- npm workspaces. No global installs (managed laptop, no admin rights).
- `prototype/` is git-ignored: it holds the Firebase config and the owner's email. Never copy either into new code.
- Payments: Paystack only (M-Pesa and card), confirmed only in a signature verified, idempotent webhook.
- Currency KES. Time zone Africa/Nairobi for display; timestamps stored in UTC.
- Login: Google and email. English at launch, i18n structure kept.
- Admins are identified by the `admin_users` table and RLS, never by an email in code.
- RLS tests: a PGlite test in Vitest is the fast local check; the pgTAP run in the CI database job is the source of truth. No Docker on this laptop.
- Debug APK: configured locally, built only in CI (no JDK on this laptop).
- Phase 0 member app is the prototype's in-scope UI with Firebase removed; community, trivia, owner revenue and the extra locales are left out.

## Open questions (before Phase 1)
See the end of this file once Phase 0 closes.
