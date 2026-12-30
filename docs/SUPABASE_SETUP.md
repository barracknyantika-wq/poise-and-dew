# Supabase setup

Every setting, key name and dashboard step for Poise and Dew. **No values belong in this file or in git.**
Values live in `apps/member/.env.local` (git-ignored) for the app, and in Supabase as Edge Function secrets for the server.

## 1. Projects
| Project | Use | Seed data |
|---|---|---|
| Current linked project (Cape Town, labelled "production" by the CLI because it is the main branch) | Development and testing until launch | **Not seeded yet**: waiting for a decision (see section 6) |
| Production (at launch, or the same project after a clean-up) | Real members | **Never** run `seed.sql` |

## 2. App variables (public, safe in the app bundle)
Set in `apps/member/.env.local`. Names only:

| Variable | Where to find it | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | Dashboard > Project Settings > API > Project URL | Must be https (http only for a local Supabase). |
| `VITE_SUPABASE_ANON_KEY` | Dashboard > Project Settings > API > anon / publishable key | The app refuses a secret or service role key and says so. |
| `VITE_REPORTS_EMAIL` | From Paula | Optional. Without it the app shows the placeholder `reports@example.com`. |
| `VITE_GOOGLE_SIGN_IN` | Set to `enabled` only after Google is configured (section 5) | Leave empty: the button stays "coming soon". |

If a required variable is missing, the dev app shows "The app is not connected yet" and names the variable (never a value).

## 3. Server secrets (never in the app)
`SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`, `FCM_SERVICE_ACCOUNT_JSON`, `FCM_PROJECT_ID`: set as Edge Function secrets (`npx supabase secrets set NAME=...` typed by you, or Dashboard > Edge Functions > Secrets). Supabase injects `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` into functions automatically.

## 4. CLI (from the repo root, no global install)
```
npx supabase login                                   # once, opens the browser
npx supabase link --project-ref <your project ref>   # once; the ref is in the dashboard URL
npm run check                                        # all pgTAP suites pass locally (PGlite) first
npx supabase migration list --remote                 # what the project already has
npx supabase db push --remote --dry-run              # what would be applied
npx supabase db push --remote --yes                  # apply migrations
npx supabase db query --remote --read-only "<sql>"   # read-only checks (section 7)
npx supabase db advisors --remote                    # Supabase security and performance checks
```
- `npx supabase test db --remote` needs Docker (it runs pg_prove in a container). This laptop has none; the CI database job runs it.
- Seed (development project only): `npx supabase db push --remote --include-seed --yes`.

## 5. Auth settings (Dashboard > Authentication)
**Sign In / Providers > Email**
- Email provider: on
- Confirm email: **on**
- Secure email change: on
- Minimum password length: **8**
- Email OTP length: **6**; Email OTP expiry: 3600 seconds

**Email Templates** (the app uses codes, not links: no deep links or domain needed yet)
- Confirm signup: include `{{ .Token }}` (the 6 digit code), for example "Your Poise and Dew code is {{ .Token }}". Remove or keep the link; the app only needs the code.
- Reset password: include `{{ .Token }}`.
- Magic link and Change email: include `{{ .Token }}` as well, for when they are used.

**URL Configuration**
- Site URL: the web dev address for now (`http://localhost:5173`); the real domain later.
- Redirect URLs: `http://localhost:5173` (web dev, Google callback when enabled). The Android app redirect is added in Phase 2.

**Rate limits**: keep the defaults; the app shows "Too many tries for now" when they are hit.

**Google** (pending, Phase 2): needs the Android signing key's SHA-1 registered in Google Cloud, an OAuth client, and Dashboard > Providers > Google with the client ID and secret. Until then keep `VITE_GOOGLE_SIGN_IN` empty. Not verified.

**SMTP**: the built-in sender is rate-limited and for testing only. Before launch set a custom SMTP sender (Dashboard > Authentication > SMTP), from an address on Paula's domain.

## 6. Decision pending: seed the linked project?
The seed adds four fake members (no passwords), routines, visits and Circles posts. It is for development only. Because the CLI labels the linked project "production" and it may become the live project, it was **not** seeded. Say "seed it" to run `npx supabase db push --remote --include-seed --yes`, or keep it clean.

## 7. Checks to run after every push
RLS on every table:
```sql
select c.relname as table_name, c.relrowsecurity as rls_on
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' order by 1;
```
Expected: 29 rows, all `true`. Grants: anon reads only `feature_flags` and `plans`; members cannot write `subscriptions`, `payments`, `reminders`, `moderation_actions`, `trivia_unlocks`; `payments.raw_payload` not readable by members (same checks as `supabase/tests/rls_coverage.test.sql`).

## 8. Advisor warnings (28 Dec 2026, superseded 30 Dec 2026)
Migration `20261231000100_private_functions.sql` moves the helpers below into `private` and removes anon's EXECUTE in `public`. After you push it, `db advisors` should show none of these; tick the item in COMPLIANCE.md. The original note follows for history.
`db advisors` reports security definer functions callable over the API. These are intentional: each answers only about the caller or checks admin itself.
`active_plan`, `answer_trivia`, `can_use_circles`, `circle_member_count`, `feature_enabled` (also anon: the app reads flags before sign in), `has_consent`, `is_admin`, `is_circle_member`, `moderate` (admins only), `plan_allows`, `trivia_tier_allowed`.
The two that would leak (`is_hidden_for_me`, `contains_blocked_term`) live in the `private` schema, which the API does not expose.

## 9. Edge Function: delete-account (you deploy it)
- Code: `supabase/functions/delete-account/` (`index.ts` is the Deno entry, `handler.ts` the tested logic). `verify_jwt = true` in `supabase/config.toml`.
- Secrets it reads, by name only: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (all three injected by Supabase) and `PAYSTACK_SECRET_KEY` (set it yourself, Dashboard > Edge Functions > Secrets, or `npx supabase secrets set PAYSTACK_SECRET_KEY=...` typed by you). It never logs headers, tokens or keys.
- Order: push migrations first (`delete_account` must exist), then `npx supabase functions deploy delete-account`.
- After deploying, check once with a test account on the phone: delete succeeds, the account is gone in Authentication > Users, and `select count(*) from account_deletions` went up by one. Also confirm the token carries `amr` with a timestamp (a fresh sign-in is required; if every attempt says "Please confirm it's you again", tell me).
