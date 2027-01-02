# Progress

Last updated: 2 Jan 2027 (task 1.14)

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
- Task 1.1 (shell, tokens, navigation, eight screen shells), built to the design addendum. Awaiting your review of the "added beyond the target images" list.
  - `packages/ui`: Button, Card/PressableCard, Chip, Switch, TickCircle, Segmented, Sheet, Skeleton, EmptyState (camellia), PageTransition/Stagger, DewdropProgress, DewdropWeek, BottomNav, NavIcon. Motion uses transform and opacity only; reduced motion falls back to fades. Adds `motion` 12.43.0.
  - `apps/member`: Today, Calendar, Routines, Reminders, Me, Membership, Welcome survey (skin step), Splash (static final frame). Sample content in `src/sample/`.
  - The client's icon PNGs are the nav icons, as CSS masks (`docs/design/icons`, shipped at 144 px).
  - Screenshots, target comparisons, reduced-motion screens and dewdrop/nav GIF+MP4 in `docs/design/built/` (`npm run capture`).
  - Smoothness probe (headless Chrome on this laptop): dewdrop fill 59.7 fps with no frame over 20 ms at 1x CPU; 57.8 fps, 11 of 370 frames over 20 ms, worst 50 ms at 4x CPU throttle. Still to confirm on a real mid-range phone.
  - Contrast: all token text pairs pass WCAG AA, including the greeting over the photo veil.

- Task 1.2 loading screen (built from scratch to the brief; no Gemini file was supplied): blush screen, one dewdrop falls and lands, two ripple rings spread, wordmark and "Your beauty, on schedule" fade in, three progress dots. About 2.6 s, transform and opacity only, inline SVG, safe areas, `role="status"` with a label. Reduced motion shows the static frame with a fade. Cold start only (module flag survives app resume). Holds on an idle loop until the app is ready (fonts now; session and data later). Android native splash and window background are #FBF1EE (default white splash images removed). GIF in `docs/design/built/motion/splash.gif`.

- Task 1.1b redesign pass, awaiting your font choice:
  - Dev-only font switcher `?font=current|a|b|c` (a Fraunces + DM Sans, b Playfair Display + Plus Jakarta Sans, c Instrument Serif + Figtree). Type tokens per pairing (weight, tracking, size scale) and a type scale (`type-display`, `type-title`, `type-headline`, `type-subhead`, `type-eyebrow`, `type-body`, `type-label`, `type-meta`, `type-numeral`, `type-accent`). Release builds contain neither the switcher nor the candidate fonts.
  - Greeting: "Good morning/afternoon/evening, Amara" (05:00 / 12:00 / 17:00), first name in italic burgundy on its own line; no comma without a name.
  - Calendar: bordered month grid (tinted weekday row, hairline cells, distinct marks per type, today with a folded corner, selected day with a lifted burgundy ring, swipe for months) and a timeline agenda (tinted cards by type, status chips, visit card with place and Directions / Reschedule), plus a Rebook soon card.
  - Me: gradient hero with ringed avatar, membership card, three stat tiles with counters, grouped beauty profile, grouped settings with icons and an inline Notifications switch, version footer.
  - Kit additions in packages/ui: CountUp, ListGroup/ListRow, IconBadge, StatusChip, EventMark, AvatarRing.
  - Captures in `docs/design/built/fonts/` (390x844 per screen and font, side-by-side sheets, full-length Calendar and Me).

- Task 1.3 database schema v1 (local; not yet pushed to Supabase, that is task 1.4):
  - 29 tables over 13 migrations: core (profiles by trigger, survey and health answers, consents, devices, prefs, feature flags), money (plans, subscriptions, payments), planner (visits, routines, steps, logs, reminders, rebooking intervals), Circles (circles, nicknames, memberships, posts, comments, reactions, reports, blocks, moderation terms and log), Trivia (questions with the prototype's 48 check-ins, progress). Details in docs/DATA_MODEL.md.
  - RLS on every table with trimmed grants; free plan limits, the 3 report rule, nickname rules, the word filter and no-move rules enforced in the database.
  - pgTAP suites written once: CI runs them on Supabase, `npm run check` runs them on PGlite through a pgTAP shim. Plus a seed for development and generated types in packages/shared.

- Task 1.4 connect to Supabase and sign in:
  - All 14 migrations pushed to the linked project (no seed). Verified on the real project: RLS on all 29 tables, anon reads only flags and plans, members cannot write money, reminders, the moderation log or trivia progress, the sign-up trigger exists on auth.users, plans, circles and the 48 trivia questions are there. Advisors: two helpers that could leak moved to a private schema; the remaining warnings are accepted (docs/SUPABASE_SETUP.md).
  - Typed Supabase client and app config in packages/shared; sessions in Capacitor Preferences on Android.
  - Email sign up with a 6 digit code, sign in, password reset, offline start with a stored session, server-ended sessions, sign out, route guard, analytics consent (first sign in and Me; since task 1.11 only in Me), Help with REPORTS_EMAIL. Google button built, pending.
  - 21 guard and session tests; docs/SUPABASE_SETUP.md.

- Task 1.4c photo hero for the signed-out screens, awaiting your review:
  - New Welcome screen; Welcome, Sign in, Sign up, Forgot password, Check your email and New password share one photo hero (camellia photo, 1080 px WebP of 63 KB with an inline blurred placeholder) with a slow drift, five CSS dew sparkles, a scrim behind the words and a fade into blush.
  - A rounded sheet rises with a spring; fields stagger in. Kit fields now have floating labels and a burgundy focus glow; buttons have a pressed state.
  - Keyboard open: the hero shrinks to a wordmark strip and the focused field scrolls into view. `adjustResize` set in the Android manifest.
  - Reduced motion: still photo, fades only. The line-drawn camellia is removed everywhere (DewdropMark and glows instead).
  - Captures in `docs/design/built/auth/` (390x844, keyboard-open, 360x740); every control measured at 44 px or more; hero text contrast 9.9:1 or more, the two-line welcome headline 3.76:1 at worst (AA large text).

- Task 1.5 Community Lounge and Care scope (docs and database, **local only, not pushed**):
  - Decisions, the post-launch list and a Care compliance section (Kenya DPA 2019, GDPR) in DECISIONS, BUILD_PLAN and COMPLIANCE.
  - Migration `20261230000100_care_and_venue.sql`: `visits.place` renamed to `venue_name` plus `venue_area`; `care_appointments` (owner only; insert needs the care flag, a plan with Care and Care consent, PD007); Care consent hidden from admins; Care reminders cleaned up with their appointment; `reminder_respects_quiet_hours()`; care flag seeded off; `plans.care_access` (Pro).
  - Fixed: `has_consent()` could pick the wrong row when a grant and a withdrawal were saved in one transaction (consents now default to `clock_timestamp()`).
  - 45 new pgTAP assertions in `supabase/tests/care.test.sql`; 204 across all suites.

- Task 1.4b + 1.5b security hardening and delete account (**local only: migrations not pushed, function not deployed**):
  - Part A: the nine RLS helpers moved to `private`; anon can execute nothing in `public`; members keep only `answer_trivia`, `moderate` (admins only inside), `circle_member_count` and `reminder_respects_quiet_hours`; default privileges revoke EXECUTE on new functions. Rule in DECISIONS and COMPLIANCE. pgTAP `function_exposure` (21).
  - Part B: `account_deletions` and `delete_account` (service role only), Edge Function `delete-account` (fresh sign-in, Paystack cancel first, a failed cancel blocks deletion), Me > Account > Delete my account in the app, public page `/delete-account` on the admin site. pgTAP `delete_account` (14); Vitest: handler (13), app screen (7), API mapping (4), page (4).

- Task 1.6 Lounge icon, subscription gate, For you cards, icons (**migration `20261231000300_my_access.sql` local only, not pushed**):
  - lucide-react for every generic icon; nav Today (Droplet), Calendar, Routines, Lounge (Paula's community icon), Me (User). Reminders behind a bell on Today with a gold "due" dot.
  - Lounge gate: coming soon (flag off), "Community Lounge is for Members" (Essential), Join the Lounge (nickname and rules), then Circles and Care; Care: "Care is part of Pro" (Member), Care consent (Pro, first use). Reads `my_access()`.
  - Today: swipeable For you cards from a rules engine in packages/shared, with page dots and Add to routine.
  - Screens in `docs/design/built/screens/` (03_today, 03b_today_for_you, 06_reminders, 09 to 14 Lounge and Care).
  - Tests: Vitest 238 (was 161); pgTAP `my_access` (14 checks).

- Task 2.1 Android pipeline and 1.7 round tick boxes (Part A):
  - `.github/workflows/android.yml`: on push to main and by hand. `npm run check`, web build, `cap sync`, debug APK artifact (14 days), release AAB signed with the upload key (skipped with a notice until the signing secrets exist). versionCode = run number + 100, versionName from `apps/member/package.json`. Secrets are written to files at build time only.
  - `.github/workflows/create-upload-key.yml`: run once by hand; keystore artifact for 1 day; prints only SHA-1 and SHA-256.
  - Actions pinned by commit SHA, `contents: read` on every job. The old android job left `ci.yml`.
  - Android: dewdrop adaptive launcher icon (vector from `DROP_PATH`, blush background, monochrome layer), matching splash, signing from environment variables only, `local.properties` ignored. 512 px Play icon in `docs/design/store/`.
  - Round tick (22 px, #B89AA1 outline, burgundy with a white tick, 44 px target) on the routine checklist, the Lounge rules, Care consent, the evening row and the survey options.
  - `docs/ANDROID_BUILD.md`: secrets, upload key, installing the APK, Firebase fingerprints, Play internal testing.
  - Tests: Vitest 252 (Android and workflow guards 11, ticks 3).

- Task 1.7 Today home and photo Welcome (Part B):
  - Welcome: full-bleed portrait, three swipeable slides with page dots, Get started and Sign in; reduced motion keeps the photo still. Text contrast measured on the photo (lowest 5.66:1).
  - Today: avatar header with the bell; glow score card (pure function in packages/shared, documented in DECISIONS); pill tabs Overview, Routine, Progress, Visits; burgundy next visit strip; Today's insights from the rules engine (no UV card); Recommended for you (two product cards, merged from For you).
  - Photos: five AI stand-ins as WebP under 150 KB, bundled; listed in docs/design/CREDITS.md for replacement before release.
  - Screens: `docs/design/built/screens/03` to `03e` (Today tabs) and `15_welcome_slide_1` to `3`, with `15_welcome_contrast.json`.
  - Tests: Vitest glow score (11), insights (5), recommended (9), Today (13), Welcome (7).

- Task 1.8 Welcome autoplay, sign in sheet, page headers (after the build 103 phone test):
  - Welcome slides play by themselves (5 s each, looping) with a segmented progress bar, crossfade and slow zoom; swipe restarts, press and hold pauses, background and leaving pause, reduced motion shows static dots. Timer rules in `auth/welcomeTimer.ts`.
  - Sign up and sign in: Welcome portrait under a plum gradient with a frosted sheet; Email, Password (strength bar), First name; burgundy pill pinned above the keyboard; one-line legal note; plain errors under the field. Camellia hero removed.
  - `@capacitor/keyboard` 9.0.0 added (resizeOnFullScreen on Android).
  - PageHeader on Calendar, Routines, Lounge and Me; the empty band above the titles is gone.
  - Screens: `docs/design/built/screens/15_welcome_slide_{1..3}_{390,360}`, `16_sign_up_{idle,keyboard}_*`, `17_sign_in_{idle,keyboard}_*`, `18_today_*` and `19` to `22` tab headers at both sizes.
  - Tests: Vitest 329 (welcome timer 8, Welcome 11, sign in sheet and keyboard 8, PageHeader 9, tab headers 3, password strength 4, filled field 2).

- Task 1.8b Today keeps the build 103 header (Barrack's choice): avatar, "Good morning," over her name, bell with the gold dot. No date line, wash or collapse; the safe area plus 12 px top padding stays. Everything below the header unchanged. Screens `03_today*` and `18_today_{390,360}`. Tests: Today header 6.

- Task 1.9 The survey is real: 7 steps ("Step n of 7") with Paula's questions and options from the prototype, word for word. Name, Skin, Hair & Nails, Frequency, Conditions, Goals, then a summary with Finish.
  - Tappable cards and chips (burgundy fill with a check, at least 48 px), Back keeps every choice, Skip on every question clears that step, nothing blocks.
  - Health questions only after a consent card (I agree / Not now), saved to `consents` as `health_answers` (`health-v1`). Without consent nothing health related is sent or kept.
  - Finish keeps a local copy of the non-health answers, upserts `survey_answers`, writes `health_answers` only with consent, sets the profile name and `survey_completed_at`. No migration needed.
  - Today's Recommended for you, the glow score's survey part (`surveyCoverage` in packages/shared) and Me's beauty profile follow the real answers.
  - Screens: `docs/design/built/screens/23_survey_step1` to `step7` at 390, plus `step5_consent` and `_full` for the long steps.
  - Tests: survey screen 13, survey API 7, surveyCoverage 9, Today follows answers 3. Vitest total 41 files, 398 tests.

- **Task 1.10: floating nav, Me, Membership, Checkout, Account and privacy, Delete account, Legal** (31 Dec 2026).
  - Floating bottom bar: a detached pill with a blur surface and a sliding burgundy pill; it hides while the keyboard, a sheet or the survey is open. One shared clearance value (`--nav-clearance`, `NAV_CLEARANCE`).
  - Me rebuilt: monogram, plan card (days used, renewal date, Manage), streak, visits kept and steps done tiles, the beauty profile with Edit, and a settings list.
  - Membership: plans and prices from the plans table ("Price to be confirmed" while null), a plan switcher, a photo placeholder, and a Checkout sheet (M-Pesa phone or Paystack's page) calling the `createCheckout` stub. No card fields anywhere (guard test).
  - Account and privacy: first name, email, sign in method, and the Push, Health (confirm before off), Care and analytics toggles. Each writes a consents row. Delete account is a password sheet.
  - Terms and Privacy render placeholder markdown from `apps/member/src/content/legal/`.
  - Migration `20270101000100_push_consent.sql` (consents accept `push_reminders`).
  - Screens: `docs/design/built/screens/24_*` at 390 x 844.

- **Task 1.11: Welcome screen, strict profile photo, terms line** (1 Jan 2027). **Local only: migrations not pushed, functions not deployed.**
  - The analytics question left onboarding; analytics stays off until she turns it on in Me > Account and privacy.
  - Welcome after the email code (six features, "Let's begin"), shown once (`profiles.welcomed_at`), then the survey.
  - Sign up and Sign in: "By creating an account you agree to our Terms of Use and Privacy Policy.", links open a sheet.
  - Profile photo on Me: camera badge, sheet (Take a photo, Choose from gallery, Remove photo), the five picture rules before the first upload (consents row), checks by magic bytes, 10 MB, 200 to 8000 px, square crop with drag, pinch and a slider, 512 x 512 JPEG, 5 changes a day, private signed URLs on Today, Me and Account, the removed notice. Never in the Lounge (guard test).
  - Database: private `avatars` bucket (JPEG, 2 MB), storage policies on `{uid}/avatar.jpg`, avatar columns and trigger, `avatar_changes`, `remove_avatar()` for staff. pgTAP `avatars.test.sql` (29).
  - Edge Functions (source only): delete-account removes the photo file; new `remove-avatar`.
  - Screens: `docs/design/built/screens/25_*` at 390 x 844 (48 px audit).
  - Vitest total 53 files, 529 tests.

- **Task 1.12: photo at sign up and in the Lounge, Routines Day and Week, Calendar Week** (2 Jan 2027). **Local only: migration not pushed.**
  - Paula's change: her photo shows to other Lounge members next to her nickname, with a switch to hide it (Account and privacy, on by default) and the v2 rules card (both consents).
  - Onboarding: sign up, code, Welcome, **Add your photo** (Choose a photo, Take a photo, Skip for now), survey. Shown once (`profiles.photo_step_seen_at`).
  - Lounge (read only): circles, Join, a circle feed and post detail with replies, `LoungeAvatar` (32/24 px, lazy, cached, the initial when there is no photo), the Options sheet and the report sheet with Profile photo, Block. Three reports hide a photo; staff can restore or remove it.
  - Database: `20270101000400_lounge_photos.sql` (visibility helper, storage read policy, `lounge_authors`, photo reports, `hidden`, `restore_avatar`, re-upload rule). pgTAP `lounge_photos.test.sql` (43).
  - Routines: Day | Week, the 160 px ring card (left today, All done with the dewdrop), checklist rows with the category dot and a 48 px tick, quick add with the plan limit (PD001 wording), a Week strip.
  - Calendar: Month | Week, a 7-day strip with dots, swipe and arrows, Today, day cards, an empty day with Add a visit prefilled; the 4 visits a month check (PD002 wording).
  - Screens: `docs/design/built/screens/26_*` at 390 x 844 (48 px audit).
  - Vitest total 57 files, 571 tests.

- **Task 1.13: Today, Routines, Calendar and visits on real data** (2 Jan 2027). **Local only: migration not pushed.**
  - Database: `20270102000100_planner_data.sql`. Step area and suggestion, visit reminder choices, reminder rows written by triggers (visits ignore quiet hours, steps respect them), `insight_tips` (20 Draft), `catalogue_products` (12 Draft), `dismissed_items` and `member_products`, with RLS. Rebooking intervals for hair and nails. pgTAP `planner_data.test.sql` (37).
  - Shared: planner repository, day boundaries in her time zone, the streak, the offline write queue, and the daily insights and products rules.
  - App: `PlannerProvider` (cache first, queue replay, server wording for plan limits); Routines, Calendar, Today, Me stats and Reminders read and write real data; loading, empty ("Nothing planned yet") and error with Retry on every list.
  - Calendar: Add visit with venue name, area, notes and reminder choices; Reschedule opens it to edit, with Delete visit; the rebook card from her last visit.
  - Routines: how often (every day, every other day, chosen days) and Delete step in the step sheet; the week fills from her real ticks, with her real streak.
  - Today: the plus saves the product and adds its step; "Not for me" turns it down.
  - Screens: `docs/design/built/screens/27_*` at 390 x 844 (48 px audit).
  - Vitest total 63 files, 631 tests.

- **Task 1.14: photo capture fix, shorter photo wording, new Welcome, Me redesign, survey picture cards** (2 Jan 2027). No migration.
  - Photo: Take a photo opens the camera and Choose a photo the Android photo picker, through `@capacitor/camera` 9.0.2 (file inputs stay for the browser). After I agree the camera opens straight away. The rules consent is saved on its own first; without migration 0400 the upload still works. Every failure shows a code, E1 to E9. Android: CAMERA permission, camera not required. pgTAP `photo_upload.test.sql` (10).
  - Shorter photo step and rules card (three lines and "Full rules in the Terms").
  - `displayName()`: NIFA or nifa shows as Nifa everywhere; the stored name is unchanged.
  - New Welcome (dewdrop with ripples, three tiles) and the Me redesign (bell, profile card, plan card, stats, beauty profile, settings with subtitles, tagline).
  - Survey: hair pattern and nail type are picture cards; until the 17 photos arrive they show rose code tiles. List and spec in `docs/design/survey-images.md`.
  - Screens: `docs/design/built/screens/28_*` at 390 x 844 (48 px audit).
  - Vitest total 68 files, 675 tests.

## In progress

- Waiting on your font choice; then remove the switcher (`apps/member/src/app/fontSwitcher.ts`, `fontParam`, `packages/ui/src/fonts/`) and the unused @fontsource packages.

## Next

- Your phone test of task 1.14 (debug APK from CI; no migration needed):
  - Me, tap the photo, Take a photo: the camera opens (the first time Android asks for camera access). Take one, crop, Use photo: it shows on Me and Today;
  - Choose from gallery: the Android photo picker opens, one photo;
  - deny camera access in Android settings, then Take a photo: "Camera access is off ... (E7)";
  - any failure shows a code in brackets; send me the code;
  - a new account with the name in capitals: Welcome says "Welcome, Nifa.";
  - Me: the bell, the plan chip and Manage open the right screens.
- You: the 17 survey photos (`docs/design/survey-images.md`), then I rerun `node scripts/capture.mjs --only=task114` for the "with pictures" screenshots. And `docs/design/reference/me-reference.png` if you want Me checked against it.
- Terms of Use: the full picture rules now live there only (the card links to them).

- You push migration `20270102000100_planner_data.sql` after `20270101000400_lounge_photos.sql` (dry run first). Until it is live, the real app cannot read or save routines, ticks or visits: each list shows "We could not load this" with Retry, and taps wait in the queue.
- Your phone test of task 1.13 (after the push):
  - Routines: add a step, tick it, close the app fully and open it again; the tick is still there. Edit it to Chosen days, then delete it;
  - turn on airplane mode, tick two steps, turn it off; within a few seconds the ticks are saved (check `routine_logs` in Supabase);
  - Calendar: add a visit with venue, area, notes and both reminders; check two rows in `reminders`; Reschedule it and check they moved; Delete visit;
  - on an Essential account, add a fifth visit in one month: the server's message shows and nothing is added;
  - Today: the insights and Recommended show Draft content; the plus adds the step to Routines; "Not for me" swaps the product;
  - sign in on a second phone: the same steps, ticks and visits appear.
- Paula: the 20 tips and 12 products (text, photos, which plan sees each tip), rebooking intervals for skin and brows (and whether hair 42 and nails 21 are right), and whether "Me time" should become something she can add.

- You push migration `20270101000400_lounge_photos.sql` after `20270101000200` and `20270101000300` (dry run first). Until it is live the real app skips the photo step (calm fallback), the switch and the Lounge feed show the calm error, and nobody else can see photos.
- Your phone test of task 1.12:
  - a new account: Welcome, Add your photo, Skip for now, the survey; sign out and in, the step does not come back;
  - Take a photo and Choose a photo from the step;
  - Account and privacy: the switch turns off and on;
  - Lounge on a Member account: join Hair, open a post, Options, Report profile photo (needs a second test account with a photo in the same circle);
  - Routines Day and Week, tick all steps for the All done ring, quick add;
  - Calendar Week: swipe left and right, Today, an empty day's Add a visit.
- **Terms of Use and Privacy Policy must now say** (for Paula and her lawyer):
  - her profile photo is optional; if she adds one it is shown to other Lounge members in the circles she shares, next to her nickname, never with her real name or email;
  - she can hide it from the Lounge at any time (Account and privacy) or remove it (Me);
  - moderators (Poise and Dew staff) can see any photo, and can hide or remove one that breaks the picture rules;
  - a photo reported by three members is hidden until a moderator reviews it, within 24 hours;
  - the photo is cropped and re-encoded on her phone; location and camera details are not kept;
  - it is stored privately (Supabase, Cape Town region), served only through short-lived links, and deleted with her account;
  - the picture rules themselves (the five rules on the card).

- You push migrations `20270101000200_welcome.sql` and `20270101000300_avatars.sql` (dry run first). Until they are live, the real app cannot load Welcome state or photos (calm fallbacks: no Welcome, the monogram).
- You deploy `remove-avatar` and the updated `delete-account` when ready (`npx supabase functions deploy remove-avatar`, then `delete-account`).
- Your phone test of task 1.11: sign up shows Welcome once; Take a photo opens the camera, Choose from gallery opens the chooser; crop and save; the photo shows on Today, Me and Account; a sixth change is refused; Remove photo.
- Admin dashboard: a "Remove photo" action that calls the `remove-avatar` function (later task).

- You push migration `20270101000100_push_consent.sql` (dry run first). Until it is live, the Push reminders toggle fails on the real project with the calm error.
- Paula: plan prices (plans.price_kes_monthly), a licensed photo per plan, and the final Terms of Use and Privacy Policy text (paste into `apps/member/src/content/legal/`).
- Your phone test of task 1.10: the floating bar on each tab, the bar hiding with the keyboard, Account and privacy toggles, Delete account showing the "Nothing was deleted" message (function not deployed).

- You push migrations `20261230000100_care_and_venue.sql`, `20261231000100_private_functions.sql`, `20261231000200_delete_account.sql` and `20261231000300_my_access.sql` (`npx supabase db push --remote --dry-run`, then without `--dry-run`), rerun `npx supabase db advisors --remote`, set `PAYSTACK_SECRET_KEY` and deploy `delete-account` (docs/SUPABASE_SETUP.md section 9).

- Your phone test of task 1.8: keyboard on sign up and sign in, Welcome autoplay, the tab headers.
- Your phone test of task 1.9: fill the survey on a new account, check Supabase has the survey_answers row, a consents row and (only after I agree) a health_answers row.
- Paula to confirm the summary text (the prototype's "Ready" paragraph mentioned $4/mo and Trivia tokens, so it is left out) and the consent card wording.

- Community Lounge home, circle feed, Care and visit venue screens, as designed in the canvas (later tasks).
- You create the GitHub secrets and run Create upload key (docs/ANDROID_BUILD.md, steps 1 to 3), then install the first debug APK.
- Task 2.x: Google sign in (needs the SHA-1 fingerprints in Firebase).
- Apply the Auth dashboard settings in docs/SUPABASE_SETUP.md section 5 (email codes).

## Decisions

- 24 Dec 2026, client scope change: Circles and Beauty Trivia are back in scope (tasks 4.6 and 4.7, tables with task 1.3). Locked rules in docs/DECISIONS.md, tables and RLS in docs/DATA_MODEL.md, Play UGC checklist in docs/COMPLIANCE.md. The plan's internal slack is gone; proposed fallback is server-side switches for both (decide by Fri 15 Jan).
- The welcome survey's questions, order and copy are locked client content; only the step counter is fixed. Task 3.1 uses the prototype's wording verbatim (the task 1.1 shell's PDF copy is replaced).
- 24 Dec 2026: answers on Circles and Trivia recorded in docs/DECISIONS.md (system circles, nicknames, moderation within 24 hours with a word filter, auto-hide after 3 reports, Trivia tiers 3 / 30 / all, lapsed plans with a 3 day grace). feature_flags (circles, trivia) added to task 1.3. Phase 4 order: reminders, payments, admin first; then Circles; then Trivia; go or no go Fri 15 Jan.
- Payment grace is 3 days (from the lapsed plan answer). Still open: how many days before expiry the M-Pesa renewal reminder goes out.

- Stack: Capacitor Android + Supabase (Cape Town). Admin is a separate app in apps/admin.
- npm workspaces. No global installs (managed laptop, no admin rights).
- `prototype/` is git-ignored and read only on disk: it holds the Firebase config and the owner's email. Never copy either into new code.
- Payments: Paystack only (M-Pesa and card), confirmed only in a signature verified, idempotent webhook.
- Currency KES. Time zone Africa/Nairobi for display; timestamps stored in UTC.
- Login: Google and email. English at launch, i18n structure kept.
- Admins are identified by the `admin_users` table and RLS, never by an email in code.
- RLS tests: PGlite in Vitest is the fast local check; the pgTAP run in the CI database job is the source of truth.
- Debug APK and release AAB: built only in CI (no JDK on this laptop), by `android.yml`. versionCode = GitHub run number + 100.
- The upload keystore is made once in CI and kept by you (two backups); the repo only ever sees it as the `ANDROID_KEYSTORE_BASE64` secret. Play App Signing holds the app signing key.
- TypeScript 6.0 (not the prototype's 7): typescript-eslint supports up to 6.0.
- Node 24 in CI (`.nvmrc`): Capacitor CLI 9 requires it. Local dev, tests and builds also work on Node 22; only `cap` commands need 24.
- No router dependency yet: a small in-house navigator (tab + pushed screen). Revisit if deep links are needed.
- `?screen=`, `?now=` and `?ticks=` URL overrides work only in dev and the capture build (`VITE_CAPTURE=true`), never in release.
- Raw screencast frames are git-ignored (86 MB); GIF/MP4 and screenshots are committed.
- 30 Dec 2026: on this laptop the full Vitest run can lose workers at start-up when the machine is busy ("Timeout waiting for worker to respond"); `npx vitest run --maxWorkers=4` runs everything green. CI is unaffected.

## Known debt

- Deleting a visit now cancels its pending reminders (task 1.13 trigger); the cancelled rows stay for the record. The step reminder window is 7 days until the task 4.1 job rolls it forward.
- The heart on Recommended cards is a mark on this phone only.

- `apps/member/src/legacy/`: the Phase 0 prototype port, unrouted since task 1.1. Delete each part when its Phase 3 task lands; the `set-state-in-effect` warning override goes with it.
- `daily-routine.png` is very detailed at nav size (24 px); judge it on a phone.
- Reminders, the intake draft and custom tabs still use browser Notification and localStorage, as in the prototype, until tasks 3.x and 4.1.
- The intake still says "Question {step} of 6". Fixed with the survey in task 3.1.

## Open questions (before Phase 1)

For you and Recommended: Paula to review the draft suggestion wording (`packages/shared/src/rules/forYou.ts`, short reasons in `recommended.ts`), the glow score weights (DECISIONS, task 1.7), the default rebooking intervals, and the Lounge and Care prices for the [PRICE] placeholders.

Photos: the five AI stand-ins (welcome, avatar, serum, cream, petals) need licensed replacements before release (docs/design/CREDITS.md).

Delete account: Paula's support email for the `/delete-account` page (placeholder now), and her accountant's confirmation that deleting in-app payment rows is fine while Paystack keeps its records (docs/DECISIONS.md, 30 Dec 2026).

Seed the linked project or keep it clean? (docs/SUPABASE_SETUP.md section 6)

Care (from Paula): yearly vs monthly prices, and is Pro the plan that includes Care? (`plans.care_access` is Pro only until she answers.)

Welcome photo: who took it and under what licence? Needed for docs/design/CREDITS.md before release (the nail studio photo too).

Circles and Trivia: answered (docs/DECISIONS.md). Pending from Paula: the takedown and reports email, 48 vs 60 trivia questions, and whether circles are per category with voluntary joining.


1. Survey numbering: "Step n of 7" counting Welcome, with the Ready screen unnumbered, as in the PDF?
2. Quiet hours: is a 1 hour visit reminder that falls in quiet hours sent anyway, or held until they end?
3. Me time: what does a me time entry contain, and does it get reminders?
4. Routines: answered in task 1.12, Day and Week replace Morning, Evening and Weekly (Paula's brief).
5. Streak: does a day count only when every step due that day is ticked?
6. Every other day: a strict 48 hour interval from the start date, or the prototype's odd days of the month?
7. Plans: monthly only, or annual too? What are the Member and Pro limits (Essential is 6 products, 4 visits a month)?
8. M-Pesa renewal: how many days before expiry is the reminder sent, and how long is the grace period?
9. Rebooking nudges: will Paula give the interval per service type, or should we propose them?
10. Assets: resolved. The loading screen was built from the brief; the icon PNGs are in.
