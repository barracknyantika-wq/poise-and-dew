# Data model notes

Planned Supabase (Postgres) tables. Notes, not migrations: task 1.3 turns these into `supabase/migrations` with RLS tests (pgTAP in CI, PGlite locally).
Rules for every table: RLS on from the first migration; timestamps are `timestamptz` in UTC; ids are `uuid`; a member is `auth.uid()`; admins are identified only through `admin_users` and `public.is_admin()`.

Helper functions (security definer, fixed `search_path`):
- `is_admin()`: exists today (Phase 0 migration).
- `has_paid_plan(uid)`: true when the member has an active Member or Pro subscription. Written by the Paystack webhook only.
- `is_circle_member(circle_id)`: the current member belongs to the circle.
- `is_hidden_for_me(author_id, content_type, content_id)`: true when the viewer blocked the author, the author blocked the viewer, the viewer reported this content, or a moderator removed it.

## Core (task 1.3)
profiles (including `timezone` and `nickname`), survey_answers, consents, visits, routines, routine_steps, routine_logs, reminders, devices, notification_prefs, plans, subscriptions, payments (unique `reference`), admin_users.
Owner-only read and write for member data; payments and subscriptions written only by Edge Functions; admins read through `is_admin()`.

## Circles and Trivia (added 24 Dec 2026, tables land with task 1.3)

### circles
- Columns: `id`, `slug` (unique), `name`, `description`, `sort_order`, `is_active`, `created_at`.
- Read: signed-in members with `has_paid_plan(auth.uid())`. Write: admins only (open question: can members create circles).

### circle_members
- Columns: `circle_id`, `member_id`, `joined_at`, `rules_accepted_version`, `rules_accepted_at`. Primary key (`circle_id`, `member_id`).
- Read: a member reads her own memberships and the memberships of circles she belongs to. Other members appear by nickname only, through a view; never by name or email.
- Insert: only herself, only with a paid plan, and only after accepting the current community rules version. Delete: only herself. Admins can remove anyone.

### posts
- Columns: `id`, `circle_id`, `author_id`, `body` (text only, length capped), `status` (`visible`, `removed`), `created_at`, `edited_at`.
- Read: circle members with a paid plan, and only rows where `status = 'visible'` and not `is_hidden_for_me(...)`.
- Insert: the author is herself, she is a circle member, she has a paid plan, and she is not suspended. Update and delete: own posts only. Moderators change `status` through `is_admin()`.
- Exposure: the app reads posts through a view that joins the author's nickname only. Posts never join profiles' name or email, survey_answers or consents.

### comments
- Columns: `id`, `post_id`, `author_id`, `body` (text only), `status`, `created_at`, `edited_at`.
- Same rules as posts, scoped through the parent post's circle. A comment is hidden when its post is hidden.

### reactions
- Columns: `id`, `target_type` (`post`, `comment`), `target_id`, `member_id`, `kind` (a short fixed list), `created_at`. Unique (`target_type`, `target_id`, `member_id`, `kind`).
- Read: same visibility as the target. Insert and delete: only her own, only with a paid plan.

### reports
- Columns: `id`, `reporter_id`, `target_type` (`post`, `comment`, `member`), `target_id`, `reason` (fixed list), `note` (optional, capped), `status` (`open`, `actioned`, `dismissed`), `created_at`, `resolved_by`, `resolved_at`.
- Insert: only as herself. Read: the reporter sees her own reports; admins see all (the moderation queue). Update: admins only.
- Effect: the reported content is hidden for the reporter at once (`is_hidden_for_me`). It hides for everyone when a moderator removes it (open question: automatic hiding after a number of reports).

### blocks
- Columns: `blocker_id`, `blocked_id`, `created_at`. Primary key (`blocker_id`, `blocked_id`).
- Insert, read and delete: only the blocker, for her own rows. The blocked member can never read a block.
- Effect: each side's posts, comments and reactions are hidden from the other (`is_hidden_for_me`).

### trivia_questions
- Columns: `id`, `sort_order`, `category`, `prompt`, `options` (jsonb), `answer_index`, `explanation`, `requires_paid_plan` (boolean), `is_active`.
- Read: signed-in members; rows with `requires_paid_plan = true` only when `has_paid_plan(auth.uid())`. Write: admins or the service role (content import from the prototype).
- `answer_index` and `explanation` are returned only after she answers (via an RPC), so a free member cannot read paid answers.

### trivia_unlocks
- Columns: `member_id`, `question_id`, `answered_index`, `answered_at`. Primary key (`member_id`, `question_id`).
- Read and write: own rows only. Insert is rejected for paid questions without a paid plan.
- With plan-based access (to confirm with Paula) this table records progress; it no longer counts earned tokens.

## RLS tests to write with task 1.3
For every table: a second member cannot read or write the first member's rows. Plus, for Circles and Trivia:
- A free member cannot read circles, posts, comments or paid trivia questions, and cannot post, comment or react.
- A post from a member she blocked, or from a member who blocked her, is not returned to her.
- A post or comment she reported is not returned to her; other members still see it until a moderator acts.
- A removed post is returned to no member, only to admins.
- No query from the Circles side can read survey_answers, consents, or another member's name or email.
- The blocked member cannot see that she is blocked.
