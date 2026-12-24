# Data model notes

Planned Supabase (Postgres) tables. Notes, not migrations: task 1.3 turns these into `supabase/migrations` with RLS tests (pgTAP in CI, PGlite locally).
Rules for every table: RLS on from the first migration; timestamps are `timestamptz` in UTC; ids are `uuid`; a member is `auth.uid()`; admins are identified only through `admin_users` and `public.is_admin()`.

Helper functions (security definer, fixed `search_path`):
- `is_admin()`: exists today (Phase 0 migration).
- `feature_enabled(key)`: reads `feature_flags`. Every Circles and Trivia policy and Edge Function checks it.
- `plan_tier(uid)`: `essential`, `member` or `pro`. A lapsed paid plan keeps its tier for a **3 day grace** after expiry, then falls to `essential`. Subscriptions are written by the Paystack webhook only.
- `has_paid_plan(uid)`: `plan_tier(uid) in ('member', 'pro')`.
- `can_use_circles(uid)`: `feature_enabled('circles')` and `has_paid_plan(uid)` and not suspended from Circles.
- `is_circle_member(circle_id)`: the current member belongs to the circle.
- `is_hidden_for_me(author_id, content_type, content_id)`: true when the viewer blocked the author, the author blocked the viewer, or the viewer reported this content.

## Core (task 1.3)
profiles, survey_answers, consents, visits, routines, routine_steps, routine_logs, reminders, devices, notification_prefs, plans, subscriptions, payments (unique `reference`), admin_users.
Owner-only read and write for member data; payments and subscriptions written only by Edge Functions; admins read through `is_admin()`.

Profile fields used by Circles:
- `nickname`: unique, case-insensitive (`citext` or a unique index on `lower(nickname)`), checked against her profile name and the word filter. Null until she first joins Circles.
- `nickname_changed_at`: a change is allowed only when this is null or more than 30 days ago (enforced in a trigger, not only in the app).
- `circles_suspended_until`: set by a moderator; null when not suspended.

### feature_flags (task 1.3)
- Columns: `key` (primary key: `circles`, `trivia`), `enabled` (boolean, default false), `updated_at`, `updated_by`.
- Read: everyone, including signed-out visitors, so the app can show or hide the features. Write: admins only, from the admin app.
- Enforcement: every Circles and Trivia read and write policy, and every related Edge Function, requires `feature_enabled(key)`. With a flag off, a modified app still gets no rows and cannot insert.
- Either feature can ship switched off and be enabled later without a new build.

## Circles and Trivia (tables land with task 1.3)

### circles
- Columns: `id`, `slug` (unique), `name`, `description`, `category` (a survey category such as `skin`, `hair`, `nails`, `goals`, or `everyone`), `source` (`system` or `admin`), `sort_order`, `is_active`, `created_at`.
- Seeded by the system from the survey categories, plus one `everyone` circle. Never from the Conditions step (health).
- Read: members where `can_use_circles(auth.uid())`. Write: admins only. Members cannot create circles in v1. No circle is invite only.

### circle_members
- Columns: `circle_id`, `member_id`, `joined_at`, `rules_accepted_version`, `rules_accepted_at`. Primary key (`circle_id`, `member_id`).
- Read: a member reads her own memberships and the memberships of circles she belongs to. Other members appear by nickname only, through a view; never by name or email.
- Insert: only herself, when `can_use_circles`, with a nickname set, and after accepting the current community rules version. Delete: only herself. Admins can remove anyone.

### posts
- Columns: `id`, `circle_id`, `author_id`, `body` (text only, length capped), `status` (`visible`, `pending_review`, `removed`), `created_at`, `edited_at`.
- Read: circle members where `can_use_circles`, only rows with `status = 'visible'` and not `is_hidden_for_me(...)`. Admins read all statuses (the moderation queue).
- Insert: the author is herself, she is a circle member, `can_use_circles` is true, and the body passes the word filter (checked on the server, in a trigger or the insert function). Update and delete: own posts only, while she has access.
- A lapsed member's posts stay `visible` to others under her nickname; she loses read and post access until she renews (after the 3 day grace).
- Moderation: `status` changes only through admins (restore to `visible`, `removed`) or the 3-report trigger (`pending_review`).
- Exposure: the app reads posts through a view that joins the author's nickname only. Posts never join profiles' name or email, survey_answers or consents.

### comments
- Columns: `id`, `post_id`, `author_id`, `body` (text only), `status` (`visible`, `pending_review`, `removed`), `created_at`, `edited_at`.
- Same rules as posts, including the word filter and the 3-report rule, scoped through the parent post's circle. A comment is hidden when its post is hidden.

### reactions
- Columns: `id`, `target_type` (`post`, `comment`), `target_id`, `member_id`, `kind` (a short fixed list), `created_at`. Unique (`target_type`, `target_id`, `member_id`, `kind`).
- Read: same visibility as the target. Insert and delete: only her own, when `can_use_circles`.

### reports
- Columns: `id`, `reporter_id`, `target_type` (`post`, `comment`, `member`), `target_id`, `reason` (fixed list), `note` (optional, capped), `status` (`open`, `actioned`, `dismissed`), `created_at`, `resolved_by`, `resolved_at`. Unique (`reporter_id`, `target_type`, `target_id`), so each member counts once.
- Insert: only as herself. Read: the reporter sees her own reports; admins see all. Update: admins only.
- Effects:
  - The reported content is hidden for the reporter at once (`is_hidden_for_me`).
  - One or two reports do not hide it for anyone else.
  - When **3 different members** have reported a post or comment, a trigger sets its `status` to `pending_review`: hidden for everyone until an admin restores or removes it.
- Target: every open report reviewed within 24 hours.

### blocks
- Columns: `blocker_id`, `blocked_id`, `created_at`. Primary key (`blocker_id`, `blocked_id`).
- Insert, read and delete: only the blocker, for her own rows. The blocked member can never read a block.
- Effect: each side's posts, comments and reactions are hidden from the other (`is_hidden_for_me`).

### moderation_terms (added by the 24 Dec answers)
- Columns: `id`, `term`, `match` (`word` or `phrase`), `created_by`, `created_at`.
- The word filter's list. Read and write: admins only. Used by the server-side check on posts, comments and nicknames.

### moderation_actions (added by the 24 Dec answers)
- Columns: `id`, `admin_id`, `action` (`restore`, `remove`, `suspend`, `unsuspend`, `dismiss`), `target_type`, `target_id`, `report_id`, `note`, `created_at`.
- Insert and read: admins only. Never updated or deleted (audit log, required by docs/COMPLIANCE.md).

### trivia_questions
- Columns: `id`, `sort_order`, `category`, `prompt`, `options` (jsonb), `answer_index`, `explanation`, `min_plan` (`essential`, `member`, `pro`), `is_active`.
- Tiers: the first 3 questions are `essential`, questions 4 to 30 `member`, the rest `pro` (Essential 3, Member 30, Pro all). The prototype has 48 questions; the decision says 60 (to confirm with Paula).
- Read: signed-in members, when `feature_enabled('trivia')`, only rows where `plan_tier(auth.uid())` is at or above `min_plan`. Write: admins or the service role (content import from the prototype).
- `answer_index` and `explanation` are returned only after she answers (through an RPC), so they cannot be read for locked questions.

### trivia_unlocks
- Columns: `member_id`, `question_id`, `answered_index`, `answered_at`. Primary key (`member_id`, `question_id`).
- Read and write: own rows only. Insert is rejected for a question above her plan tier, or when Trivia is switched off.
- Records her progress; tokens are no longer counted.

## RLS tests to write with task 1.3
For every table: a second member cannot read or write the first member's rows. Plus, for Circles, Trivia and the switches:
- With `circles` or `trivia` switched off, no member (paid or not) can read or write those tables.
- A free member cannot read circles, posts or comments, and cannot post, comment or react.
- A paid member whose plan expired keeps access for 3 days, then loses it; her existing posts stay visible to others.
- A suspended member cannot post, comment or react.
- A post from a member she blocked, or from a member who blocked her, is not returned to her. The blocked member cannot see the block.
- A post she reported is not returned to her; with 1 or 2 reports other members still see it; with 3 reports from different members it is returned to no member, only to admins.
- The same member reporting twice counts once.
- A removed post is returned to no member, only to admins; a restored post is visible again.
- A post or nickname containing a filtered word is rejected.
- A nickname that is already taken (any letter case) is rejected; a second change within 30 days is rejected.
- Trivia: Essential sees 3 questions, Member 30, Pro all; answers are not readable for locked questions.
- No query from the Circles side can read survey_answers, consents, or another member's name or email.
