# Poise and Dew: Prompts for Claude Code

Paste these into Claude Code in VS Code, in order. Start every prompt in plan mode for anything that touches more than one file. Paste the terminal output back when Claude Code asks for it.

## Prompt 0: Kickoff (first session only)
```
Read CLAUDE.md, docs/BUILD_PLAN.md and everything in docs/prototype-analysis. Do not write code yet.
Enter plan mode and give me:
1. Your understanding of the product in 10 lines.
2. Any gaps or contradictions between the plan and the prototype analysis.
3. The exact scaffold you propose for Phase 0: folders, packages, scripts, and the CI workflow.
4. The questions you need answered before Phase 1.
Then wait for my answers.
```

## Phase 0: Scaffold
```
Do task 0.1, 0.2 and 0.3 from docs/BUILD_PLAN.md.
Create the npm workspaces monorepo from the layout in CLAUDE.md. Copy the prototype into /prototype and leave it untouched. Bring the prototype's React UI into apps/member as the starting point, remove Firebase from it but keep a note of what each Firebase call did, and make sure it still runs. Add TypeScript strict mode, ESLint, Prettier, Vitest and a GitHub Actions workflow for typecheck, lint and tests.
Create docs/PROGRESS.md and .env.example. Fill in the Commands section of CLAUDE.md when you are done.
Commit in small steps. At the end tell me which commands to run on Windows PowerShell to start the app, and what I should see.
```

## Phase 1.1: Shell, tokens and navigation
```
Do task 1.1. The design source is docs/design. Read the design PDF and match it closely.
Set up the tokens from CLAUDE.md as Tailwind theme values, load Cormorant Garamond 600 and Inter, and build the app shell with the five tab bottom navigation: Today, Calendar, Routines, Reminders, Me.
The Calendar, Routines and Reminders icons are the client's own PNG files in assets/icons. Use them as CSS masks so they take the current colour, grey when idle and white inside the burgundy pill when active. Draw Today as a dewdrop and Me as a simple bust, in a similar bold outline style.
Build static shells for all eight designed screens with sample content, and a reusable DewDrop component that takes a fill from 0 to 1. Tell me which screens still need designs.
```

## Phase 1.2: Loading screen
```
Do task 1.2. The SplashScreen component written by Gemini is in docs/design/SplashScreen.tsx.
Review it against this spec: about 2.6 seconds, only transform and opacity animated, inline SVG, reduced motion shows a static frame with a simple fade, safe area insets respected, role status and an aria label. Fix anything that does not meet it.
Show it only on a cold start, not when the app returns from the background. If the app data is not ready when the animation ends, hold on the idle loop, then exit when ready. Add tests for the show and hide logic.
```

## Phase 1.3: Database
```
Do task 1.3. Plan the schema first and show it to me before you write any migration.
Tables: profiles (including timezone), survey_answers, consents, visits, routines, routine_steps, routine_logs, reminders, devices, notification_prefs, plans, subscriptions, payments (unique reference), admin_users.
Rules: RLS on every table, a member reads and writes only her own rows, payments and subscriptions are written only by Edge Functions, admins are identified through admin_users and never through a client claim. Add indexes for the queries the screens will run. Add seed data for plans and a demo member.
Write migrations in supabase/migrations and pgTAP or Vitest tests that prove a second member cannot read or write the first member's rows in any table. Tell me how to run the migrations against my Supabase project.
```

## Phase 1.4: Auth
```
Do task 1.4. Replace the prototype's Firebase Auth with Supabase Auth using Google and email. Create the profile row on first sign in with the device timezone. Keep the session on the device. Build log out and delete account, where delete removes all of the member's data. Handle expired sessions and network errors with a calm message. Tell me exactly what to configure in the Supabase and Google consoles, one step at a time.
```

## Phase 2: Android pipeline
```
Do tasks 2.1 and 2.2. I cannot run Android Studio on this laptop, so everything must build in GitHub Actions.
Add Capacitor Android with package id ke.co.poiseanddew.app. Generate the adaptive icon from the dewdrop and set the system splash background to #FBF1EE. Create a workflow that builds a debug APK on every push and uploads it as an artifact, and a second workflow that builds a signed release AAB on a version tag using keystore secrets. Generate the upload keystore for me, tell me how to back it up, and list every GitHub secret to create. Then add Capgo OTA the way it is set up in the Kengele project.
```

## Phase 3.1 and 3.2: Survey and rules engine
```
Do tasks 3.1 and 3.2. Plan first.
Build the survey from the prototype's eight steps, one question per screen with the step chips, progress bar and a back button. Insert a consent step before the conditions question, and save nothing health related unless she agrees. Save answers to survey_answers and let her edit them later from Me.
In packages/shared write the rules engine as pure functions with unit tests: starter routine from answers, rebooking intervals by service type, the daily suggestion, and the free plan limit check. Every survey option must be covered by a test. Show me the rules in a readable table so I can confirm them with Paula.
```

## Phase 3.3 to 3.7: Calendar, routines, Today, Me
```
Do tasks 3.3 to 3.7 one at a time, with a commit after each. Match docs/design.
Calendar: month grid with dots for visits, routines and me time, a day list, and add, edit and delete a visit. Routines: morning, evening and weekly tabs, steps with a reminder time, schedules, a daily check in, a streak, and the dewdrop week row. Today: next visit, the dewdrop card, what is left and one suggestion. Me: profile, plan card, beauty profile chips and settings.
Use the database through a small data layer with cached reads so today's routine and upcoming visits work offline. Ticking a step must update Today and the dewdrop immediately.
```

## Phase 4.1 and 4.2: Reminders
```
Do tasks 4.1 and 4.2. Plan first, and explain how you avoid duplicate and missed reminders.
Reminders are scheduled on the server. Store fire_at in UTC. pg_cron runs every minute and calls the send-due-reminders Edge Function through pg_net. The function claims due rows with FOR UPDATE SKIP LOCKED, sends in batches through FCM HTTP v1 using a service account stored as an Edge Function secret, and marks rows sent. Visits get a reminder 24 hours and 1 hour before. Routines get reminders at the member's times in her timezone, created seven days ahead and refreshed nightly. Respect quiet hours and the switches in the Reminders screen. Cancel reminders when a visit is rescheduled or deleted. Add rebooking nudges from the rules engine.
On Android, ask for notification permission at a good moment with a clear explanation, and create notification channels for visits and routines. Tell me how to test a reminder on my phone with the app fully closed.
```

## Phase 4.3: Membership and Paystack
```
Do task 4.3. Plan first and show me the payment flow as a numbered list before coding.
Edge Functions: paystack-init creates a transaction for a plan in KES, with the M-Pesa mobile money channel or card. paystack-webhook verifies the x-paystack-signature header with HMAC SHA512 over the raw body, handles charge.success and the subscription events, is idempotent through the unique payment reference, and activates or extends the subscription. Cards renew automatically through Paystack subscriptions. M-Pesa cannot be charged automatically, so send a renewal notification before the plan expires and let her pay again in two taps. Enforce the free plan limits in the database.
Never put the Paystack secret key in the app. Never mark a payment successful from the app. Use the Paystack hosted form for cards. Write tests for a replayed webhook, a bad signature, and a payment that is never completed. Give me the test M-Pesa and card steps for the Paystack test mode.
```

## Phase 4.4: Admin dashboard
```
Do task 4.4 in apps/admin, following the designed dashboard screen. Admin only sign in using admin_users. Pages: members list with search, plans, payments with status and reference, and revenue by day, week and month with a simple chart. Read only first. Deploy to Cloudflare Pages and tell me the steps. Prove with a test that a normal member cannot read any admin data.
```

## Phase 5: Hardening and launch
```
Do tasks 5.1 and 5.2. First write a test plan with the phones and scenarios, then run the automated parts.
Security pass: run every RLS test, scan the repo and the built bundles for secrets, confirm that the service role key and the Paystack secret key appear in no bundle, test the webhook with a bad signature, run a dependency audit, and list anything risky. Fix what you can and list the rest for me.
```
```
Do task 5.4. Draft the privacy policy, the account deletion page and the support page as static pages for the domain, written for the Kenya Data Protection Act, naming Supabase, Firebase and Paystack as processors, and explaining the optional health answers and consent. Then draft the Play Data Safety answers, the store listing text, and the list of screenshots I need to capture. Mark anything a lawyer should check.
```

## Prompts you will reuse

Start of a session:
```
Read docs/PROGRESS.md and the next unfinished task in docs/BUILD_PLAN.md. Tell me in five lines where we are and propose today's plan. Wait for my go ahead.
```

End of a session:
```
Update docs/PROGRESS.md with what is done, what is in progress, the next step, any decisions made today and open questions. Make sure everything is committed and CI is green. Then give me a three line summary I can send to Paula.
```

A bug:
```
Here is the problem, what I expected, and the terminal output: [paste]. Find the root cause before changing anything, explain it in two lines, then fix it and add a test that would have caught it.
```

A change request from Paula:
```
Paula asked for: [paste her words]. Check it against the scope in CLAUDE.md. Tell me if it is inside the agreed scope, how much work it is, and which files it touches. Do not build it until I say so.
```
