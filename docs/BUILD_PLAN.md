# Poise and Dew: Build plan

Start: Thu 24 Dec 2026. Launch target: Sat 23 Jan 2027. Buffer: Sat 24 and Sun 25 Jan.

> **Scope change, 24 Dec 2026:** Circles (about 6 days) and Beauty Trivia (about 2 days) are back in scope and added to Phase 4. The launch date stays Sat 23 Jan, so the slack inside the plan is gone; see "Schedule impact" under Phase 4.
The app may be ready before these dates. Google's steps (the 14 day closed test and the review) set the earliest launch, so pull everything else forward wherever possible. The client facing dates in the work plan PDF stay as they are.

## Dates at a glance

| Phase | Dates | What exists at the end | Gate |
| --- | --- | --- | --- |
| 0 Accounts and repo | Thu 24 to Sun 27 Dec | Accounts started, repo, scaffold, decisions answered | Decisions below answered |
| 1 Foundation and designs | Mon 28 to Thu 31 Dec | App shell with navigation and loading screen, tokens, database with RLS, login | Paula signs off the designs on Thu 31 Dec |
| 2 Android pipeline | Fri 1 to Sat 2 Jan | Signed build from CI, first test version on Google Play closed testing | 14 day clock starts Sat 2 Jan |
| 3 Core | Mon 4 to Sun 10 Jan | Survey, calendar, visits, routines, Today, profile | Test build on Paula's phone by Mon 11 Jan |
| 4 Features | Mon 11 to Sun 17 Jan | Reminders, Paystack membership, admin dashboard with moderation, Circles, Trivia | A real reminder, a test payment, and a reported post hidden and moderated on a real phone |
| 5 Test and launch | Mon 18 to Sat 23 Jan | Final build submitted Tue 19 Jan, live on Play | Google approves |

## How every working session runs
1. Read docs/PROGRESS.md and the task in this plan.
2. Plan mode: write the plan, wait for approval.
3. Build in small steps. Typecheck, lint and tests after each step.
4. Commit with a clear message.
5. Test on a real Android phone or the browser phone view.
6. Update docs/PROGRESS.md.

Done means: typecheck, lint and tests pass, RLS tests pass if the database changed, it works on a phone, it is committed, and PROGRESS.md is updated.

## Decisions needed before Phase 1
1. App name and package id. Proposed: Poise and Dew, ke.co.poiseanddew.app. The package id cannot change after the first publish.
2. Sign in at launch: Google and email. Phone number login only if Paula chooses an SMS provider.
3. Plan prices in KES, and the free plan limits. The prototype used 6 products and 4 visits a month.
4. Google developer account type. A personal account needs the 14 day closed test with 12 testers. An organization account skips it but needs a D-U-N-S number.
5. Domain name, bought for a year in Paula's name.
6. The health conditions question stays optional and behind a consent step.

## Phase 0: Accounts and repo (Thu 24 to Sun 27 Dec)
Light days. Claude Code cannot do the account steps, so these are yours or Paula's.

You do:
- Supabase: create the Pro project in the Cape Town region. Create it under an organization Paula owns, or transfer it to her at handover.
- Firebase: a project used only for push. Add the Android app with the package id above and download google-services.json.
- GitHub: a private repo under barracknyantika-wq.
- Domain and Cloudflare: buy the domain, add it to Cloudflare, point it at Cloudflare Pages later.
- Google Play Console: Paula opens the developer account (USD 25) and starts identity verification now, because it can take days.
- Paystack: Paula starts business verification. Use test keys until it is approved.
- Upload key: Claude Code generates it, you back it up in two places and never commit it.

Claude Code does:
- 0.1 Scaffold the npm workspaces monorepo, copy the prototype to /prototype, bring its UI into apps/member, set up TypeScript, lint, formatting, a test runner and a GitHub Actions workflow for typecheck, lint and tests. Done when: install, dev, typecheck, lint and test all run clean.
- 0.2 Add CLAUDE.md, docs/BUILD_PLAN.md, docs/PROMPTS.md, docs/PROGRESS.md, docs/prototype-analysis and docs/design. Done when: Claude Code can summarize the product from these files alone.
- 0.3 Create .env.example listing every variable, with no values.

## Phase 1: Foundation and designs (Mon 28 to Thu 31 Dec)
- 1.1 Design tokens, fonts, and the app shell with the five tab bottom navigation. Done when: all eight designed screens exist as static shells that match the design PDF.
- 1.2 Loading screen from the Gemini component, shown only on a cold start. Done when: it plays once, then hands over to the app, and respects reduced motion.
- 1.3 Database schema version 1 with RLS and tests. Tables: profiles, survey_answers, consents, visits, routines, routine_steps, routine_logs, reminders, devices, notification_prefs, plans, subscriptions, payments, admin_users. Also, pulled forward for the scope change: circles, circle_members, posts, comments, reactions, reports, blocks, moderation_terms, moderation_actions, trivia_questions, trivia_unlocks, and feature_flags (circles, trivia: read by the app, enforced by the server, so either feature can ship switched off and be enabled later without a new build). Rules in docs/DATA_MODEL.md. Done when: every table has RLS and a passing test proving one member cannot read or write another member's rows, and that blocked and reported content is hidden.
- 1.4 Auth with Google and email, profile created on first sign in, session kept on the device, log out and delete account. Done when: sign up, log in, log out and account deletion all work on a phone.
- 1.5 Designs for the screens still to be done: sign up and log in, intro slides, add a visit and visit details, routine editor, payment and receipt, notifications list, edit profile and survey answers, empty and error states, admin dashboard. You design these on the canvas and send them to Paula.
- Gate, Thu 31 Dec: Paula signs off the designs. Later changes use the two included rounds.

## Phase 2: Android pipeline (Fri 1 to Sat 2 Jan)
- 2.1 Capacitor Android project with the package id, adaptive icon from the dewdrop, and the system splash colour set to #FBF1EE. Done when: the app opens on a phone.
- 2.2 GitHub Actions: build a debug APK on every push, and a signed release AAB on a version tag. Keystore and passwords in GitHub secrets. Done when: you can download the APK from a run and install it.
- 2.3 Upload the first AAB to the Play closed testing track on Sat 2 Jan, add at least 12 tester emails, and start the 14 day clock.
- 2.4 Capgo OTA for web layer updates to testers, as in Kengele.
Risk: if Paula's Play account is not verified by Fri 1 Jan, this slips day for day.

## Phase 3: Core (Mon 4 to Sun 10 Jan)
- 3.1 Survey: the eight steps from the prototype, one question per screen, a consent step before the conditions question, answers saved to survey_answers. Done when: skipping the conditions step works and nothing health related is saved without consent.
- 3.2 Rules engine in packages/shared as pure, unit tested functions: starter routine from survey answers, rebooking intervals per service type, daily suggestion, free plan limit checks. Done when: the tests cover every survey option.
- 3.3 Calendar: month view with dots for visits, routines and me time, a day list, add, edit and delete a visit. Done when: it matches the design and survives an app restart.
- 3.4 Routines: morning, evening and weekly tabs, steps with a reminder time, schedules (every day, every other day, chosen weekdays), a daily check in, a streak, and the dewdrop progress. Done when: ticking a step updates Today and the week drops immediately.
- 3.5 Today screen: next visit, the dewdrop card, what is left, one suggestion.
- 3.6 Me screen: profile, member plan card, beauty profile chips, edit my answers, settings list.
- 3.7 Offline: upcoming visits and today's routine are readable without internet.
- Gate, Mon 11 Jan: a test build on Paula's phone.

## Phase 4: Features (Mon 11 to Sun 17 Jan)
Order: reminders (4.1, 4.2), payments (4.3) and the admin dashboard with moderation (4.4, 4.4b) first; then Circles (4.6); then Trivia (4.7). Go or no go for Circles and Trivia in the release on Fri 15 Jan.
- 4.1 Reminders on the server. pg_cron runs every minute and calls a send-due-reminders function through pg_net. The function claims due rows with FOR UPDATE SKIP LOCKED, sends in batches through FCM HTTP v1, and marks them sent. Visits get a reminder 24 hours and 1 hour before. Routines get reminders at the member's times in the timezone stored on her profile. Quiet hours and the switches in the Reminders screen are respected. Rescheduling or deleting a visit cancels its reminders. Rebooking nudges use the intervals from the rules engine. Done when: a reminder arrives on a real phone with the app fully closed.
- 4.2 Android notification permission asked at a good moment, not at first launch, with a clear explanation. Notification channels for visits and routines.
- 4.3 Membership and Paystack. Edge functions: paystack-init (M-Pesa and card, KES) and paystack-webhook (verify the signature, idempotent by reference, activate or extend the subscription). Cards renew automatically through Paystack subscriptions. M-Pesa cannot be charged automatically, so members get a renewal notification before expiry. Free plan limits enforced in the database. Done when: a test M-Pesa and a test card payment each activate a plan once, and a replayed webhook changes nothing.
- 4.4 Admin dashboard: sign in for admins only, member list, plans, payments, revenue by period. Done when: an admin sees a test payment and a member cannot open the dashboard.
- 4.4b Moderation queue in the admin dashboard: reported posts and comments, hide or remove, warn or suspend a member, every action logged. Required for Play (docs/COMPLIANCE.md).
- 4.5 Changes round 1 from Paula's feedback on the Phase 3 build.
- 4.6 Circles (about 6 days), after 4.1 to 4.4. System circles from the survey categories plus Everyone (never Conditions); a feed per circle; text posts, replies and reactions; a unique nickname chosen at joining with a suggestion, no real names, changeable once per 30 days; community rules accepted before the first post; a server-side word filter; report and block from any post, comment or member; a post hidden for everyone after 3 reports from different members, pending review; paid plan required with the 3 day grace, checked on the server; behind the `circles` feature flag. No direct messages, no images in v1. Health answers are never shown. Done when: on a real phone a paid member posts, replies and reacts; a free member cannot post or read; a reported post disappears for the reporter at once; a third report hides it for everyone and it reaches the moderation queue; a blocked member's posts disappear for the blocker; switching the flag off hides Circles without a new build.
- 4.7 Beauty Trivia (about 2 days), after Circles. Questions from the prototype's content loaded as trivia_questions with a plan tier: Essential 3, Member 30, Pro all (the prototype has 48; the decision says 60, to confirm with Paula); checked on the server; progress saved in trivia_unlocks; behind the `trivia` feature flag. Done when: each plan sees exactly its questions, answers to locked questions cannot be read, progress survives a reinstall, and switching the flag off hides Trivia without a new build.

**Schedule impact (Phase 4).** Work in Phase 4 grows from about 7 to about 15 days inside the same 7 calendar days, with the submission still on Tue 19 Jan. The order protects the launch: reminders, payments and the admin dashboard are built first, so if time runs out it is Circles or Trivia that is late, not the core.
- The Circles and Trivia tables, their RLS and the feature flags land with task 1.3 (28 to 31 Dec), not in Phase 4.
- Trivia content (the prototype's questions) is prepared during Phase 3.
- Phase 5 keeps only the essential testing before Tue 19 Jan.
- There is no slack left before submission; the Sat 24 and Sun 25 Jan buffer is the only cushion, and it falls after the launch target.
- **Fri 15 Jan, go or no go:** each of Circles and Trivia is either on in the release or ships switched off through `feature_flags` and is turned on after launch without a new build. Circles can only go on once docs/COMPLIANCE.md is complete, including Paula's takedown contact email.

## Phase 5: Test and launch (Mon 18 to Sat 23 Jan)
- 5.1 Test on at least four Android phones and versions, including a low end one and a small screen. Fix layout, performance and permission problems.
- 5.2 Security pass: RLS tests all green, secrets scan, no service role or Paystack secret in any bundle, webhook signature test, dependency audit.
- 5.3 Switch Paystack to live keys once approved and run one real small payment end to end.
- 5.4 Privacy policy page, account deletion page, and support page on the domain. Play Data Safety form. Store listing with the icon, screenshots from the designs, and the feature graphic.
- 5.5 Changes round 2.
- 5.6 Submit the production release on Tue 19 Jan. Launch target Sat 23 Jan.
- 5.7 Handover: transfer Supabase, Firebase, Cloudflare, the domain and the Play account to Paula's ownership, hand over a credentials list and the docs, then two months of free bug fixes begin.

## Post-launch (after Sat 23 Jan)
Agreed 30 Dec 2026, not scheduled before launch:
- Salon and dermatologist provider profiles, provider subscriptions, availability, calendar linking and QR codes.
- Care (Pro): the database is built behind the `care` flag (task 1.5). The Care screens are not scheduled yet; if they ship before launch, docs/COMPLIANCE.md (Care) must be complete first.

## Risks and how we handle them
- Google verification and the 14 day test can slip the dates. Start early, and ask Paula about an organization account.
- Production access after the closed test is reviewed by Google, so the submission date may move.
- Paystack live approval is done by Paystack. Test keys let everything else continue.
- Paula's feedback speed. The plan assumes one day.
- The prototype's checkout asks for card details inside the page. Never reuse it. Cards go through Paystack's hosted form.
- Scope creep. Anything outside CLAUDE.md scope is written down and agreed before it is built.
- Circles and Trivia (added 24 Dec) remove the plan's internal slack. Mitigation: schema and feature flags in 1.3, the core features first in Phase 4, and a go or no go on Fri 15 Jan with either feature able to ship switched off.
- User generated content brings Play policy duties (reporting, blocking, moderation, rules, takedown contact). If Circles is not ready to meet docs/COMPLIANCE.md by submission, it ships switched off.

## What we need from Paula
Logo and brand files, final app name, plan names and KES prices, free plan limits, the Play account and Paystack account, testers' emails (12 or more), and feedback within one day.
