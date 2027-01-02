# Decisions

Locked product decisions. Newest first. Change one only with the client's agreement, and record the change here.
Working decisions about tooling and setup live in docs/PROGRESS.md.

## 31 Dec 2026: The welcome survey saves (task 1.9)
- Seven steps: the prototype's six questions plus its "Ready" summary. Questions, options and their order are Paula's, word for word. The prototype's per-step "Next: ..." buttons become one Continue, and "Complete Welcome" becomes Finish, as the task asked.
- The summary leaves out the prototype's "Ready" paragraph: it quotes old prices ($4/mo, $39/yr) and Trivia tokens that no longer exist. For Paula to confirm.
- Nothing is preselected (the prototype preselects combination skin, 3B hair and two goals). An unanswered step stays empty, so suggestions and the glow score's survey part only use what she chose.
- Skip clears that step's answers and moves on; Continue never blocks. Tapping a chosen option again clears it.
- Health consent is recorded when she taps: I agree writes `granted = true`, Not now writes `granted = false` (which also deletes any earlier health answers through the existing trigger). Skip on that step writes nothing. When she already agreed, the card is not shown again.
- At most 12 conditions (the `health_answers` limit); the 16 options stay, a note appears at 12.
- The phone keeps a local copy of the non-health answers only (`pnd.survey.<member id>`), so Today reacts offline. Health answers are never stored on the phone. If Finish cannot reach the server, her answers stay on the phone and Finish later lets her into the app; the survey is asked again on the next online start, prefilled.
- Glow score survey coverage: skin counts the skin type; hair counts any hair question (pattern, porosity, scalp, wash-day frequency); nails count type or frequency. The formula is unchanged.

## 31 Dec 2026: Today keeps the avatar header (task 1.8b)
- **Today uses its own header, not PageHeader.** Barrack preferred the build 103 layout: a 40 px round avatar with a thin cream ring, a small muted "Good morning," (afternoon, evening) over her first name in Cormorant at 30 px, and the 44 px white bell with the gold dot on the right. No date line, no rose wash, glow or droplet, and it does not stick or shrink on scroll. Top padding stays at safe area plus 12 px, so there is no empty band. The avatar still opens Me. Code: `apps/member/src/screens/today/TodayHeader.tsx`.
- **Calendar, Routines, Lounge and Me keep PageHeader** with its API unchanged.

## 30 Dec 2026: Welcome autoplay, sign in sheet, page headers (task 1.8)
- **Welcome autoplay.** Each slide shows for 5 seconds and the last loops to the first. A segmented progress bar replaces the dots (finished segments full, the active one filling, upcoming ones empty; not tappable). The photo crossfades over 600 ms and zooms slowly from 1.00 to 1.06; the words slide up 12 px. A swipe changes the slide and restarts the clock. Autoplay pauses while she presses and holds the photo, while the app is in the background, when Welcome is left, and while focus is inside the slides (keyboard and screen reader users are not moved on). With reduced motion (Android WebView reports "Remove animations" as prefers-reduced-motion) there is no autoplay, zoom or slide, a crossfade only on swipe, and static dots. The rules live in a pure reducer, `apps/member/src/auth/welcomeTimer.ts`, with tests.
- **One portrait for three slides** until more licensed photos arrive: each slide frames it differently (`focus` in `WELCOME_SLIDES`), so a slide can take its own photo later without code changes.
- **Sign up and sign in continue the Welcome**: the same portrait under a plum gradient, a small wordmark and back chevron, and a frosted blush sheet (radius 28, 92 percent blush with blur, solid where blur is not supported). The camellia hero is retired; forgot password and the code screen use the same sheet with unchanged content.
- **Field order on sign up: Email, Password, First name.** Keyboard Next walks them in that order and Done on First name submits. Sign in: Email, Password (Go submits). Fields are a fixed 56 px in every state; the label floats inside the same box.
- **The main button is pinned above the keyboard** while it is open (sticky footer on the sheet's background with a soft top shadow); the subtitle, the "At least 8 characters" line and the one-line legal note step aside so the heading, all fields and the button fit at 360 x 740. The capture checks this and fails otherwise.
- **Keyboard plugin**: `@capacitor/keyboard` 9.0.0. Its `resize: body` applies on iOS only; on Android the equivalent is `resizeOnFullScreen: true` (the WebView resizes even edge-to-edge) on top of `adjustResize`. The sheet also reads the plugin's keyboard height and lifts itself by any overlap the WebView did not absorb.
- **Errors in plain words, under the field**: a wrong password and a too-short password appear under Password; anything else in the inline alert, always from our own message list, never raw server text.
- **One PageHeader on every tab** (`packages/ui/src/PageHeader.tsx`): safe area plus 12 px, Cormorant 30 px title and a muted subtitle, each on one line, a rose wash with one blurred glow and a 6 percent Droplet outline. Sticky; on scroll it collapses to a 20 px title on a blurred solid with a hairline. Today's greeting steps down to no less than 22 px so her name always shows. Content per tab: Today greeting and date, bell, avatar; Calendar month and year, visits this month, month arrows; Routines "N of M done this morning / this evening / this week" with a ring and the bell; Lounge "Together, privately" (switches to "Tonight's conversation" once topics exist); Me with the plan as a pill. The avatar opens Me. Routines leaves out the avatar so its subtitle is not cut at 360 px.

## 30 Dec 2026: Today home and photo Welcome (task 1.7 part B)
- **Welcome (signed out)** is a full-bleed portrait with three swipeable intro slides (planner; routines and reminders; Community Lounge), page dots that follow the swipe, a white "Get started" pill and "I already have an account. Sign in". Sign in and sign up keep the 1.4c photo hero. The page dots are indicators: 44 px tap targets would break the design's tight dots, and swiping (or arrow keys on the focused slides) moves between slides. Every white text line is measured against the photo in the capture; the lowest is 5.66:1.
- **Glow score** (`packages/shared/src/rules/glowScore.ts`) is a friendly summary of planner activity over the last 30 days. **It is not skin analysis and makes no medical or cosmetic claim**; the "How is this worked out?" sheet says so.
  - Routine = steps ticked ÷ steps due (no steps yet: 60).
  - Skin, Hair, Nails = the same for that area's steps (no steps: 65 if she answered that survey section, else 50).
  - Streak = full days in a row ending today (an unfinished today does not break it) ÷ 14, capped at 100.
  - Visits = kept ÷ (kept + missed); upcoming visits do not count (no visits: 70).
  - Score = 0.35 Routine + 0.35 mean(Skin, Hair, Nails) + 0.15 Streak + 0.15 Visits, rounded and clamped to 0 to 100. A new member starts at about 50 to 55; never NaN.
  - Change = (score − score of the 30 days before) ÷ that score, as a percent; hidden ("Your first month") when the earlier 30 days have no data.
- **Today's insights** (`rules/insights.ts`): routine on track (half or more of today's steps), a step missed yesterday, a rebooking due within 3 days of her usual interval, and SPF when her morning has no SPF step. **No UV card**: the app has no weather source and never shows made-up conditions; a real source would become one more rule.
- **Recommended for you** replaces the 1.6 For you row (merged, not both): the same rules engine, its first two picks shown as product cards with a short reason from her answers, a heart (saved locally for now) and a plus that adds the step. Product photos are local placeholders until the admin app can upload them.
- **Tabs on Today:** Overview (default: next visit, insights, recommended), Routine (the checklist and dewdrop), Progress (30 day chart), Visits.
- **Photos** are AI-generated stand-ins, to be replaced with licensed photography before release (docs/design/CREDITS.md).
- Until Phase 3, Today reads sample history (`apps/member/src/sample/planner.ts`).

## 30 Dec 2026: Android pipeline and round tick boxes (task 2.1, 1.7 part A)
- **Builds run only in GitHub Actions.** `android.yml` makes a debug APK (14 day artifact) on every push to main, and a release AAB signed with the upload key. Without all four signing secrets, the release job is skipped with a notice and the run stays green.
- **Versions:** versionCode = GitHub run number + 100 (`VERSION_CODE_OFFSET`); versionName = `apps/member/package.json` version.
- **Signing:** an upload key made once by `create-upload-key.yml`, kept by Barrack in two backups; Play App Signing holds the app signing key. Gradle reads signing values from environment variables only.
- **Secrets:** written to files at build time, never echoed; actions pinned by commit SHA with read-only permissions. A Vitest guard checks the pins, the permissions, the release skip guard and that no line expands a secret.
- **Launcher icon and splash:** the brand dewdrop as a vector adaptive icon on blush, the same drop on the native splash. No new artwork.
- **Round tick:** every checkbox is the design's round tick (22 px circle, 1.5 px #B89AA1 outline, burgundy with a white tick, 44 px target). Consent boxes stay real checkbox inputs underneath.

## 30 Dec 2026: Lounge tab, plan gate, For you cards, icons (task 1.6)
- **Navigation:** Today, Calendar, Routines, Lounge, Me. The Lounge tab uses Paula's community icon file as supplied (112 px mask, like the other client icons). Reminders move behind a bell at the top right of Today, with a gold dot when something is due today.
- **Naming:** user-facing headings say "Community Lounge"; Circles stays the name of the groups inside it. Code and table names are unchanged.
- **Flag off:** while the `circles` flag is off, the Lounge tab stays in the nav and says "Community Lounge is coming soon" (chosen over hiding the tab). Care says the same while the `care` flag is off.
- **Gates, in order:** circles flag, a paid plan (`can_use_circles`), then a nickname and community rules acceptance; inside, Care needs the care flag, a Pro plan, then explicit Care consent (unticked box, wording version `care-v1`; community rules `community-rules-v1`). RLS enforces all of it on the server; the app gate is for comfort.
- **`my_access()`:** one public RPC for the app, with no argument (answers only about the caller), built from the private helpers RLS uses, so the app never re-computes the 3 day grace. It follows the function exposure rule: authenticated only.
- **For you:** a rules engine in packages/shared picks up to three cards (hair, skin, nails) from her survey option keys; a card she adds is not offered again. The suggestion wording is **our draft for Paula to review**; the survey's own wording stays locked.
- **Add to routine is local for now:** the step goes into the app's routine list; writing `routine_steps` comes with the Phase 3 data layer.
- **Icons:** lucide-react for every generic icon (also in packages/ui). Brand artwork stays as drawn: the dewdrop marks and progress, the loading animation, the animated tick, the Google logo and Paula's own icon files. Today is lucide Droplet and Me is lucide User, as in the design canvas.

## 30 Dec 2026: Delete account (task 1.5b)
Required by Google Play, and urgent because Care is health data.
- **Where:** in the app at Me > Account > Delete my account, and on the public page `/delete-account` (admin site) with an email route for anyone who can't use the app.
- **Confirmation:** she types DELETE and re-enters her password or an emailed code. The server needs a sign-in from the last 10 minutes (the token's `amr` timestamp). Cancel is as large as Delete; nothing is pre-filled.
- **Order on the server:** Edge Function `delete-account` checks her token, cancels any Paystack card subscription first, then calls `public.delete_account(her id)`. If the cancel fails, nothing is deleted and she is told, so she is never charged after deletion. M-Pesa plans renew by hand, so there is nothing to cancel.
- **Lounge content is deleted, not anonymised:** her posts, her replies, other members' replies under her posts, reactions on her content and reports about her or her content. She asked for deletion, so we delete.
- **Payments are deleted with the account** (the existing cascade). Paystack's own records remain the accounting record. *For Paula's accountant to confirm* that this meets the record-keeping rules; if not, we switch to keeping payments with the member link removed.
- **Kept:** moderation log entries (admin accountability; after deletion they point to no one), and an `account_deletions` row with only a random id and a time. No personal data.
- **One exception to the function exposure rule below:** `delete_account` is a definer function in `public` because the Edge Function reaches it through the API. It is executable by `service_role` only, never by anon or members.

## 30 Dec 2026: Database function exposure (task 1.4b, part A)

- Every function in `public` can be called over the API (`/rest/v1/rpc`) by anyone holding EXECUTE on it.
- **Rule:** a new security definer function goes in the `private` schema unless the app calls it as an RPC. `private` is not exposed by the API; members get USAGE on it only so RLS policies can evaluate.
- An RPC that stays in `public` must: revoke EXECUTE from `public` and `anon`, grant only the roles that call it (`authenticated`, or `service_role` for server-only work), check the caller inside the function, and set `search_path = ''` with fully qualified names.
- Today's public RPCs: `answer_trivia`, `moderate` (admins only, checked inside), `circle_member_count` (a count, or null without access), and the pure rule `reminder_respects_quiet_hours`. Everything else, including `plan_allows`, `active_plan` and `is_admin`, is in `private`. The app reads plan limits from `plans`; the server enforces them with triggers.
- Default privileges grant no EXECUTE on new functions in `public` or `private`.
- Enforced by `supabase/tests/function_exposure.test.sql`.

## 30 Dec 2026: Community Lounge, visit venues and Care (task 1.5)

Requested by the client (Paula). Database built and tested locally (not pushed yet); no UI.

### Community Lounge
- The member-facing name for Circles is **Community Lounge**. Code, tables, routes and docs keep `circles`.

### Visit venue
- A visit can have a venue: `venue_name` (salon or clinic) and `venue_area` (town or place). Both optional free text.
- `venue_name` replaces the earlier `visits.place` column (renamed, not duplicated).

### Care (Pro feature)
- Private appointments for a skin, hair or scalp condition: condition, facility name and area, doctor name (optional), date and time (stored in UTC), notes and prescription notes. Text only: no photos or files.
- Conditions: psoriasis, eczema, acne, hyperpigmentation, keloids, hair loss, other.
- Care is behind the `care` feature flag (seeded off) and a plan's `care_access` (Pro only for now). Both are checked on the server.

### Care is health data
- It needs its own explicit consent (`consents.kind = 'care'`), separate from the survey's health consent.
- Never shown in the Community Lounge, never sent to analytics or any third party.
- Included in the member's own data export; deleted with her account (including its reminders).
- Withdrawing consent stops new entries and edits. Existing entries stay readable by her until she deletes them.
- Owner only. No admin or moderator access, and admins cannot see whether she gave Care consent. The service role touches Care only for her own export and her account deletion; no app screen or admin tool reads it.
- Care reminders reuse the reminders table and engine (target type `care_appointment`). Fire times are UTC. Like visit reminders, they ignore quiet hours.

### Post-launch (after 23 Jan), not built now
- Salon and dermatologist provider profiles, their subscriptions, availability, calendar linking and QR codes.

### Open with Paula
- Yearly vs monthly prices.
- Is Pro the plan that includes Care?

## 28 Dec 2026 (later): Photo hero for the signed-out screens (task 1.4c)

- The line-drawn camellia is gone from the whole app. Real photography leads the signed-out screens; elsewhere the dewdrop (DewdropMark) and soft gradient glows replace it. Drawn flowers and emoji are not to come back.
- A Welcome screen is the first signed-out screen (Create an account / Sign in). After a session ends on the server she lands on Sign in with the explanation instead.
- One hero is shared by Welcome, Sign in, Sign up, Forgot password, Check your email and New password, each with its own headline. Consent and legal pages stay plain.
- Keyboard: the hero collapses to a wordmark strip when the visual viewport shrinks, or on a touch screen when she taps a field (new Android with edge-to-edge may not resize the WebView). Autofocus alone does not collapse it. No keyboard plugin.
- Photo licence is still to confirm (docs/design/CREDITS.md) and must be settled before release.
- The optional bloom video is supported by the hero but not shipped; it needs its own licence entry and must stay under 1.5 MB.

## 28 Dec 2026: Sign in (task 1.4)
- Email sign up is confirmed with a **6 digit code** typed in the app; password reset uses a code too. No email links, so no deep links or domain are needed before Phase 2. The email templates must include `{{ .Token }}` (docs/SUPABASE_SETUP.md).
- Sign in methods at launch: email and Google. Google is built but **pending** until the Phase 2 signing key; it makes no call until `VITE_GOOGLE_SIGN_IN=enabled`.
- Analytics: nothing is collected unless she opts in (consents, kind `analytics`), off by default and switched on only by her, in Me > Account and privacy (task 1.11 removed the first sign in question). Events are a fixed allowlist with no names, emails, survey or health answers, or free text. No analytics provider is installed yet; when Firebase Analytics is added its collection starts disabled and follows this consent.
- `REPORTS_EMAIL` is configuration (`VITE_REPORTS_EMAIL`), shown as a placeholder until Paula confirms the address.
- Delete account (BUILD_PLAN 1.4) is deferred to a task 1.4b: it needs an Edge Function using the service role.

## 24 Dec 2026 (later): Answers on Circles and Trivia, feature switches, survey wording

### Circles: which circles exist
- Circles are created by the system from the survey categories, plus one **Everyone** circle.
- Admins can add more circles. Members cannot create circles in v1.
- No circle is invite only; any member with access can join any circle.
- The **Conditions** step is health information and never becomes a circle (circles never expose health answers).
- Assumption to confirm with Paula: circles are per category (for example Skin, Hair, Nails, Goals), not per answer value, and joining is the member's choice, so circle membership does not reveal her survey answers.

### Nicknames
- Chosen when she first joins Circles. The app offers a generated suggestion she can accept or change.
- Unique (case-insensitive). Real names are not allowed: the nickname is checked against her profile name and the word filter.
- Changeable once every 30 days.

### Moderation
- Done by Paula or someone she appoints, in the admin app.
- Target: every report reviewed within 24 hours.
- A word filter runs on the server before a post or comment is saved; blocked words stop the post with a calm message. The word list is managed by admins.
- A post is hidden for everyone automatically once **3 different members** report it, and waits for review.
- One report does not hide a post for others. It stays hidden for the member who reported it (docs/DATA_MODEL.md, `is_hidden_for_me`).
- On review an admin can **restore** the post, **remove** it, or **suspend** the member from Circles. Every action is logged.

### Trivia access by plan
- Essential: 3 questions. Member: 30 questions. Pro: all questions (60 in this decision).
- Note: the prototype contains **48** trivia questions (12 in each of its four files). Either Paula supplies 12 more to reach 60, or Pro gets all 48 until more are added. To confirm with Paula.
- This replaces the prototype's tokens with plan-based access.

### When a plan lapses
- Her posts and comments stay visible to others under her nickname.
- She loses read and post access to Circles, and access to Trivia beyond the Essential 3.
- Access returns as soon as she renews.
- A 3 day grace period applies after expiry, the same grace as for payments.

### Takedown and reports contact
- A contact email for takedown requests and reports is needed from Paula before Circles can be switched on (docs/COMPLIANCE.md). **Pending.**

### Feature switches
- A `feature_flags` table (circles, trivia) is added in task 1.3. The app reads it to show or hide the features; the server enforces it (RLS and Edge Functions), so a switched-off feature cannot be used even by a modified app.
- Either feature can ship switched off and be enabled later without a new build.
- Go or no go for Circles and Trivia in the release: **Fri 15 Jan**.

### Welcome survey wording
- Task 3.1 uses the prototype's questions, wording and options word for word.
- This replaces the design PDF's skin step in the task 1.1 shell (five options, different helper text). The prototype has seven skin options.
- Only the step counter is fixed.

## 24 Dec 2026: Scope change, Circles and Beauty Trivia back in scope

Requested by the client (Paula). Planned in docs/BUILD_PLAN.md as tasks 4.6 and 4.7; tables in docs/DATA_MODEL.md; store rules in docs/COMPLIANCE.md.

### Welcome survey content is locked
- The welcome survey's questions, their order and their copy are the client's content, as in her prototype.
- They must never be rewritten, reworded, reordered, merged or trimmed.
- Only the step counter is fixed (the prototype shows "Question x of 6"; it must match the real number of steps).

### Circles (the members section)
- A feed per circle, with replies and reactions. No direct messages in v1.
- Text only in v1: no images, video, voice or link previews.
- Members post under a nickname. Their name, email and photo are never shown in Circles.
- Circles never expose health answers or any survey answer.
- Circles require a paid plan. This is enforced on the server (RLS and Edge Functions), not only in the app.
- Reporting, blocking, a moderation queue, community rules acceptance and a takedown contact ship with Circles (docs/COMPLIANCE.md).

### Beauty Trivia
- Part of Trivia is free; the rest requires a paid plan, enforced on the server.
- The prototype's trivia tokens are replaced by plan-based access (tiers decided above).

### Still out of scope
AI Insights, share as picture, PayPal, iOS, languages other than English, salon booking with time slots, beauty team.

## 31 Dec 2026: Task 1.10, floating nav and the account screens

Deviations from the task 1.10 brief, and choices the brief left open:

- **Usage analytics toggle kept** in Account and privacy, next to Push, Health and Care. The brief lists three toggles; removing the analytics switch would take away a choice members have today.
- **Delete account is password only.** The sheet replaces the old type-DELETE and emailed code steps. Google members (once Google sign in lands) will need a re-auth path here.
- **A 404 from delete-account** (the function is not deployed yet) shows the calm "Nothing was deleted" message, never the platform's raw text. She is signed out only after a successful delete.
- **Essential has no Choose button.** There is nothing to pay; the pinned area says "Essential is free, nothing to pay." Choose is also hidden on her current plan.
- **Photo slot** is a rose gradient with `data-todo="stock-photo"` and a code TODO, not visible text. No AI images.
- **Phone numbers:** 07, 01, 7, 1, 254 and +254 forms normalise to `2547XXXXXXXX` or `2541XXXXXXXX` (Safaricom's 011x numbers are valid M-Pesa lines). The field shows a +254 hint, not a fixed prefix.
- **Feature checklist** is built from the plans table columns (steps, visits, Beauty Trivia tier, circles, care), because there is no features column. "Daily checklists and reminders" is listed on every plan.
- **Language** is a static row reading "English", not a button.
- **Haptics skipped:** no Capacitor Haptics plugin is installed, and the brief said to use it only if it was.
- **Push consent kind:** migration `20270101000100_push_consent.sql` adds `push_reminders` to the consents kind check (pgTAP covered). Not pushed by me.
- **Routes:** `privacy_consent` and `delete_account` removed; `terms` and `privacy` added.
- **48 px targets:** BackButton, the password show/hide button, Switch and the Me Edit link grew to 48 px. The Segmented control has a new `lg` size for the new screens; Today's tabs keep 44 px so Today stays untouched.
- **Switch draws with CSS transitions** instead of motion: a state that arrived before motion's lazily loaded features was drawn as off.
- **Copy pointer updated:** the analytics explainer and the survey's health consent lines said "Me, Privacy and consent"; they now say "Me, Account and privacy". This is the screen's name, not survey question wording.

## 1 Jan 2027: Task 1.11, Welcome, profile photo, terms line

- **Analytics is off by default and there is no onboarding question.** The "Help us make Poise and Dew better?" screen is gone. `analytics.track` sends nothing until she switches Usage analytics on in Me > Account and privacy (that writes the consents row, as before). Tests check a new account has no choice and a spy transport receives nothing.
- **Welcome once.** `profiles.welcomed_at` (migration `20270101000200_welcome.sql`). Members who finished the survey before this change are backfilled with `coalesce(survey_completed_at, created_at)`, so they never see it. Order after the email code: Welcome, then survey Step 1 of 7. Offline with no cached answer counts as welcomed, so it never blocks the app.
- **Terms line** replaces the generic footer legal line on Sign up and Sign in ("By creating an account you agree to our Terms of Use and Privacy Policy."). The links open the legal text in a sheet over the form, so what she typed stays.
- **Two migrations, not one**: `20270101000200_welcome.sql` and `20270101000300_avatars.sql`, so each can be pushed and checked on its own.
- **Staff means any `admin_users` row** (owner or staff), through `private.is_admin()`. There is no separate moderator role yet.
- **Moderator removal goes through the `remove-avatar` Edge Function.** Supabase blocks SQL deletes on `storage.objects`, so `public.remove_avatar(target, reason)` does the database side (staff check, status `removed`, reason, moderation log) and the function then deletes `{target}/avatar.jpg` with the service role. The function calls the RPC with the caller's own JWT, so the staff check always runs in SQL. It always deletes the one fixed path, so a retry after a storage failure still cleans up.
- **Rules and the daily limit are enforced on the server too.** Storage insert and update on the avatars bucket need the `profile_photo_rules` consent and fewer than 5 changes in 24 hours; the profile trigger refuses the 6th change (PD007). A trigger alone could not stop repeated file uploads.
- **Only new photos count toward 5 a day.** Removing her photo is not counted, so she is never stuck with a photo she wants gone.
- **Only one path per member**: `{uid}/avatar.jpg`, JPEG only, 2 MB cap in the bucket. The phone re-encodes every photo to 512 x 512 JPEG at 0.85 from pixels only, so EXIF and GPS never leave the phone.
- **Type checks use the first bytes, never the name or the browser's type.** GIF, SVG, HEIC, BMP, TIFF, PDF, a renamed .exe and a GIF/PNG polyglot are refused.
- **Today falls back to the monogram**, not the sample stock photo, when she has no photo or it cannot be fetched.
- **Signed URLs** last 1 hour and are reused for 55 minutes, keyed by path and update time, so a new photo shows at once.
- **Delete account removes the photo file** after Paystack and before her rows. If the file cannot be removed, nothing is deleted.
- **No Capacitor plugin.** A plain file input (`accept="image/jpeg,image/png,image/webp"`, `capture="user"` for Take a photo) uses Android's own chooser and camera through the WebView.
- **Auth Back button and text links grew to 48 px** (they were 44 px), so the new 48 px audit passes on Sign up and Sign in.


## 2 Jan 2027: Task 1.12, photo in the Lounge, Routines Day and Week, Calendar Week

- **Reversal of the 1.11 rule (Paula's decision).** Her profile photo is now shown to other Lounge members next to her nickname. 1.11 said only she and moderators see it; that no longer holds. Migration `20270101000400_lounge_photos.sql`.
- **Who sees a photo** (`private.avatar_visible_to_me(owner)`, security definer, used by the storage policy and `lounge_authors`):
  - always the owner and staff;
  - any other member only when **all** of these hold: she can use Circles (her plan and the switch), the owner's photo is `active`, the owner's "Show my photo in the Lounge" is on, the owner has a nickname and her latest `profile_photo_public` consent is a grant, **they share a circle**, neither has blocked the other, and the viewer has not reported that photo.
  - The shared circle rule is ours: it keeps the photo to people who can already see her posts.
- **Nobody can list the bucket.** The new storage select policy allows one exact object, `{uid}/avatar.jpg`, per owner; the folder is checked as a uuid before the cast. A member can "list" only the photos she may already open one by one.
- **`lounge_authors(ids)` instead of an author view.** It returns `member_id`, `nickname` and `avatar_path` only for authors of posts or replies she can see (or herself, or anyone for staff). The path is filled only when the photo is visible. Capped at 100 ids. Never a name or email.
- **No member lists.** `circle_members` RLS still lets a member read only her own row.
- **Reports on photos.** Report target `profile_photo`. Three open reports from different members set the photo to `hidden` (the owner still sees it, with a notice). Staff can `restore_avatar` (hidden back to active, reports dismissed) or `remove_avatar` (also works on hidden, reports actioned).
- **After hidden or removed, only a new file brings it back.** `avatar_flagged_at` is set on hide or remove; going back to `active` needs a storage object updated after that moment, else PD008 "Please choose a new photo." Flags use `clock_timestamp()` because the real storage trigger rewrites `updated_at`.
- **Rules card v2** (`photo-rules-v2`). Rule 4 now says Lounge members can see the photo. I agree writes both `profile_photo_rules` and `profile_photo_public`. A member with a 1.11 photo sees the card once on Me; until she agrees her photo is not shown in the Lounge (the server checks the consent).
- **Photo step once, after Welcome.** `profiles.photo_step_seen_at`, backfilled from `welcomed_at`, so existing members never see it. Skip for now and a finished upload both mark it. Offline with no cached answer counts as seen, so it never blocks the app.
- **The Lounge feed is read only in this task.** Circles list, Join, a circle feed and post detail with replies, the Options sheet (Report post or reply, Report profile photo, Block) and the report sheet. Writing posts and replies comes later. Joining a circle is allowed (existing RLS).
- **The Lounge header avatar** comes from AppShell, so the Lounge screen never imports her own photo (guard test `lounge-privacy.test.ts`: images only through `LoungeAvatar`, no names or emails, no health or Care data).
- **Routines: Day and Week replace Morning, Evening and Weekly.** Day lists every daily step plus weekly steps on their day (the day is read from the step's detail, "Saturdays"; a weekly step naming no day shows every day). The PageHeader stays (title, "X of Y done today", the bell); its small ring gave way to the 160 px ring card.
- **Quick add and the step sheet share one rule** (`validateNewStep` in packages/shared): 1 to 60 characters after trimming, and her plan's step limit with the server's PD001 wording. The limit comes from the plans table and her subscription (`usePlanLimits`); until both load, the app assumes Essential. Steps stay local until Phase 3. With the 9 sample steps an Essential member always sees the limit message, which matches what the server would say.
- **Add visit checks the monthly limit first** (`validateNewVisit`, PD002 wording) against the sample visits in the chosen month. Visits stay local until Phase 3.
- **Calendar Week cards show visits and me time only.** Routines run every day and live on the Routines tab, so a day with neither is "Nothing planned for this day." with Add a visit (date filled in).
- **Week swipe uses pointer events** (the month's 60 px threshold, shared `swipeDirection`), so it works on the phone and can be tested; the strip has no drag animation, only the slide between weeks.
- **No haptics.** The Capacitor Haptics plugin is not installed and no dependency was added.
- **48 px targets on the new screens.** The Lounge header avatar and tabs, the Routines bell, the Calendar arrows and the visit card actions grew to 48 px (Today's header is unchanged). The week strips reach 16 px past the page padding so seven 48 px days fit on a 360 px phone.

## 2 Jan 2027: Task 1.13, Today, Routines, Calendar and visits on real data

- **The server is the source of truth; the phone keeps a copy.** `PlannerProvider` shows the cached snapshot at once (`pnd.planner.{member}`), then reads the server (steps, 60 days of ticks, visits from 90 days back, saved products, dismissals, tips, catalogue, rebooking intervals, upcoming reminders, her time zone) and caches that.
- **Offline writes go into a queue** (`pnd.planner.queue.{member}`) and are replayed oldest first: after a write, when the phone comes back online, when the app comes back to the front, and every 30 s while writes wait. Queued writes are laid over each fresh read so her taps never flicker away.
- **Ids are made on the phone** (`crypto.randomUUID`), so a replayed write is the same row. Last write wins per row.
- **Ticks are idempotent**: one row per step per day (upsert on `step_id, log_date`, ignore duplicates). Days are her own time zone's (`profiles.timezone`); timestamps are stored in UTC.
- **Writes that can meet a plan limit wait for the server when online** (a new step, a visit). She sees the server's own words (PD001, PD002) before anything appears. Offline they queue; if the server refuses at sync, the change is undone on screen and a banner shows the same words. The app still checks the limit first, so she rarely gets that far.
- **Reminder rows are written by the database, not the app** (members cannot insert into `reminders`).
  - Visits: one row per chosen offset (default 1 day and 1 hour before). They ignore quiet hours. Rescheduling moves them; cancelling or deleting cancels them. A row already sent for the same moment is never sent again.
  - Steps: the next 7 days of occurrences by cadence, in her time zone, moved to the end of her quiet hours when they fall inside. The reminder job (task 4.1) rolls the window forward.
- **Service kind from keywords** (`serviceKind`): nails, brows, skin, hair, otherwise other. Rebooking intervals seeded for hair (42 days) and nails (21 days) only; a rebooking card shows from 3 days before the interval ends, and not while a visit of that kind is booked ahead.
- **Insights, in this order**: a due visit, a broken streak (2 days or more), the most skipped step (2 or more misses in the last 7 days), a tip for her goals. At most 3. Due visits, a broken streak and skipped steps stay while they are true (their wording varies by day); **only tips and products avoid repeating yesterday's** (your answer).
- **Yesterday's tip and products are remembered on the phone** (`pnd.daily.{member}`), so they do not follow her to a new phone. A guess; cheap to move to the server later.
- **Recommended comes from `catalogue_products`**: fitted to her answers, ordered by a hash of her id and the date, never a product she saved or turned down, avoiding yesterday's pair when others fit. The plus saves the product (`member_products`) and adds its step (your answer); "Not for me" writes `dismissed_items`. The heart stays a mark on this phone only (unchanged layout).
- **Tip and catalogue content is Draft** (20 tips, 12 products, marked "Draft, Paula to replace"). Members read only active rows (tips also by plan); staff write.
- **The streak rule is unchanged** (moved to `packages/shared/src/planner/streak.ts`).
- **Calendar**: marks, agenda and the month count come from her visits and the steps due each day; cancelled visits are not counted. The agenda groups steps into Morning routine, Weekly care and Evening routine lines. "Me time" stays in the legend only, as nothing creates it yet.
- **Reminders screen**: the Coming up list is read only and shows her pending reminder rows. The old per-row switches went (they were never saved). The bell's dot means a reminder arrives today.
- **48 px**: the new chips (reminder choices, schedule, days), "Not for me", Retry and the product card buttons are 48 px. Today's header and tabs are the build 103 design at 44 px, unchanged as the brief asked.


## 2 Jan 2027: Task 1.14, photo capture fix, Welcome, Me, survey pictures

- **Camera plugin calls: `takePhoto` and `chooseFromGallery`**, not `getPhoto` and `pickImages` as the brief said. In `@capacitor/camera` 9 those two are deprecated and these are their replacements with the same options: quality 90, orientation corrected, no editing, one photo. The Android picker needs no storage permission on Android 10 and later.
- **Why photos failed:** the WebView ignores the file input's `capture`, so the gallery opened. After I agree, the picker was opened after an await and the tap no longer counted. Both consents were saved in one insert, so without migration 0400 the whole insert failed and storage refused every upload. The read after a good upload asked for a 0400 column. And any row level security error was shown as the daily limit.
- **The storage policy is unchanged:** it checks `profile_photo_rules`, which the app now saves first and on its own. `profile_photo_public` is saved next; if the server refuses that kind (0400 not live), the app carries on and the rules alone count.
- **A saved photo is never reported as failed.** If the profile read after the upload fails, the app shows the photo it just saved.
- **Error codes:** E1 rules not saved, E2 photo unreadable or wrong type or size, E3 upload refused or failed, E4 profile not updated (also remove), E5 offline, E6 daily limit (PD007 only), E7 camera access off, E8 camera or picker failed, E9 still too large after cropping. The message ends "(E3)." and only `photo E3` is logged.
- **In the browser**, the file input is still clicked after I agree (browsers usually allow it within a few seconds of the tap). If not, her next tap works. The phone does not use the inputs.
- **Capacitor sync:** the committed `capacitor.settings.gradle` and `app/capacitor.build.gradle` were already stale (no plugins listed) because CI regenerates them with `cap sync` before every build. They are left as they are. The local sync cannot run here (the Capacitor CLI needs Node 24).
- **Title Case for display only** (`displayName` in packages/shared): all capitals or all lower case become Title Case per word, including after a hyphen or apostrophe; a mixed-case name is shown as typed. Account's edit field shows what she typed.
- **Welcome:** the tiles use Lucide CalendarDays, Sparkles and Users (Lucide only). The ripples are CSS (3 s loop, 1 s apart); under reduced motion they are three still rings.
- **Me:** no reference image was in the repo, so it follows the written brief. The bell's dot stays gold, as on Today, not red. The progress bar and status chip left the plan card; a cancelled plan says "Ends {date}". The beauty profile shows one chip each for skin, hair and nails (the first answer of each); goals are not shown there. The version stays, small, under the tagline.
- **Survey pictures:** the survey has no nail shape question, so the pictures are on hair pattern (12) and nail type (5). Files are found by name at build time; a missing file shows a rose tile with the code. No images were added or generated.
- **Survey Skip** is now 48 px wide (it was 47, found by the capture audit).
