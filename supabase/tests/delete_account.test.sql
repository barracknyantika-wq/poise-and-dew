-- Delete account: after delete_account(A) no row in any table points at A, rows that pointed at
-- her content through target_id are gone, B keeps her own data, and only the service role can run it.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

-- Every foreign key column in public that points at a member (auth.users or profiles), counted
-- for one member. Returns the tables that still hold rows for her, or null when none do.
create function pg_temp.tables_with_rows_for(member uuid)
returns text
language plpgsql
as $$
declare
  fk record;
  n integer;
  found text[] := '{}';
begin
  for fk in
    select c.conrelid::regclass::text as tbl, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.contype = 'f'
      and c.connamespace = 'public'::regnamespace
      and c.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
  loop
    execute format('select count(*) from %s where %I = $1', fk.tbl, fk.col) into n using member;
    if n > 0 then
      found := found || (fk.tbl || '.' || fk.col);
    end if;
  end loop;
  return nullif(array_to_string(found, ', '), '');
end;
$$;

-- Rows in every member table, for B and for A, before the deletion.
create function pg_temp.row_counts_for(member uuid)
returns jsonb
language plpgsql
as $$
declare
  fk record;
  n integer;
  out jsonb := '{}';
begin
  for fk in
    select c.conrelid::regclass::text as tbl, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.contype = 'f'
      and c.connamespace = 'public'::regnamespace
      and c.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
  loop
    execute format('select count(*) from %s where %I = $1', fk.tbl, fk.col) into n using member;
    out := out || jsonb_build_object(fk.tbl || '.' || fk.col, n);
  end loop;
  return out;
end;
$$;

-- ---- Seed A (to delete) and B (to keep) in every member table ------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'delete_account.a@example.test', '{"display_name":"Amara"}'),
  ('00000000-0000-0000-0000-00000000000b', 'delete_account.b@example.test', '{"display_name":"Wanjiru"}'),
  ('00000000-0000-0000-0000-0000000000ad', 'delete_account.admin@example.test', '{}');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000000ad', 'owner');

insert into public.survey_answers (member_id, skin_type) values
  ('00000000-0000-0000-0000-00000000000a', 'combination'), ('00000000-0000-0000-0000-00000000000b', 'oily');
insert into public.consents (member_id, kind, granted, wording_version) values
  ('00000000-0000-0000-0000-00000000000a', 'health_answers', true, 'v1'),
  ('00000000-0000-0000-0000-00000000000a', 'care', true, 'v1'),
  ('00000000-0000-0000-0000-00000000000b', 'analytics', true, 'v1');
insert into public.health_answers (member_id, conditions) values ('00000000-0000-0000-0000-00000000000a', '{eczema}');
insert into public.devices (member_id, fcm_token) values
  ('00000000-0000-0000-0000-00000000000a', 'token-a'), ('00000000-0000-0000-0000-00000000000b', 'token-b');
insert into public.subscriptions (member_id, plan_key, status, channel, current_period_end) values
  ('00000000-0000-0000-0000-00000000000a', 'pro', 'active', 'card', now() + interval '30 days'),
  ('00000000-0000-0000-0000-00000000000b', 'member', 'active', 'mpesa', now() + interval '30 days');
insert into public.payments (member_id, plan_key, amount_kes, reference, status) values
  ('00000000-0000-0000-0000-00000000000a', 'pro', 1500, 'ref-a', 'success'),
  ('00000000-0000-0000-0000-00000000000b', 'member', 800, 'ref-b', 'success');
insert into public.visits (member_id, service, venue_name, starts_at) values
  ('00000000-0000-0000-0000-00000000000a', 'Silk press', 'Maison', now()),
  ('00000000-0000-0000-0000-00000000000b', 'Braids', 'Studio', now());
insert into public.routines (id, member_id, part, name) values
  ('10000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'morning', 'Morning'),
  ('10000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', 'evening', 'Evening');
insert into public.routine_steps (id, member_id, routine_id, name) values
  ('20000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-0000000000a1', 'Cleanse'),
  ('20000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-0000000000b1', 'Tone');
insert into public.routine_logs (member_id, step_id, log_date) values
  ('00000000-0000-0000-0000-00000000000a', '20000000-0000-0000-0000-0000000000a1', current_date),
  ('00000000-0000-0000-0000-00000000000b', '20000000-0000-0000-0000-0000000000b1', current_date);
insert into public.care_appointments (id, member_id, condition, facility_name, starts_at) values
  ('c0000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'eczema', 'Skin Clinic', now() + interval '3 days');
insert into public.reminders (member_id, target_type, target_id, offset_minutes, occurrence_date, fire_at) values
  ('00000000-0000-0000-0000-00000000000a', 'care_appointment', 'c0000000-0000-0000-0000-0000000000a1', 60, current_date + 3, now() + interval '3 days'),
  ('00000000-0000-0000-0000-00000000000a', 'routine_step', '20000000-0000-0000-0000-0000000000a1', 0, current_date, now()),
  ('00000000-0000-0000-0000-00000000000b', 'routine_step', '20000000-0000-0000-0000-0000000000b1', 0, current_date, now());
insert into public.trivia_unlocks (member_id, question_id, answered_index)
select m, (select id from public.trivia_questions order by sort_order limit 1), 0
from unnest(array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[]) m;

-- The Lounge: both in the Hair circle; A posts, B replies and reacts on it and reports it and A;
-- A replies on B's post and reacts to it; blocks both ways.
insert into public.nicknames (member_id, nickname) values
  ('00000000-0000-0000-0000-00000000000a', 'dewdrop_a'), ('00000000-0000-0000-0000-00000000000b', 'glow_b');
insert into public.circle_members (member_id, circle_id)
select m, (select id from public.circles where slug = 'hair')
from unnest(array['00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b']::uuid[]) m;
insert into public.posts (id, author_id, circle_id, body) values
  ('40000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', (select id from public.circles where slug = 'hair'), 'A asks about wash day'),
  ('40000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', (select id from public.circles where slug = 'hair'), 'B shares a tip');
insert into public.comments (id, author_id, post_id, body) values
  ('50000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', '40000000-0000-0000-0000-0000000000a1', 'B replies to A'),
  ('50000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', '40000000-0000-0000-0000-0000000000b1', 'A replies to B');
insert into public.reactions (member_id, target_type, target_id, kind) values
  ('00000000-0000-0000-0000-00000000000b', 'post', '40000000-0000-0000-0000-0000000000a1', 'heart'),
  ('00000000-0000-0000-0000-00000000000b', 'comment', '50000000-0000-0000-0000-0000000000a1', 'hug'),
  ('00000000-0000-0000-0000-00000000000b', 'comment', '50000000-0000-0000-0000-0000000000b1', 'sparkle'),
  ('00000000-0000-0000-0000-00000000000a', 'post', '40000000-0000-0000-0000-0000000000b1', 'helpful'),
  ('00000000-0000-0000-0000-00000000000b', 'post', '40000000-0000-0000-0000-0000000000b1', 'heart');
insert into public.reports (reporter_id, target_type, target_id, reason) values
  ('00000000-0000-0000-0000-00000000000b', 'post', '40000000-0000-0000-0000-0000000000a1', 'spam'),
  ('00000000-0000-0000-0000-00000000000b', 'member', '00000000-0000-0000-0000-00000000000a', 'harassment'),
  ('00000000-0000-0000-0000-00000000000a', 'post', '40000000-0000-0000-0000-0000000000b1', 'other');
insert into public.blocks (blocker_id, blocked_id) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a');
insert into public.moderation_actions (admin_id, action, target_type, target_id, note) values
  ('00000000-0000-0000-0000-0000000000ad', 'dismiss', 'member', '00000000-0000-0000-0000-00000000000a', null);

select isnt(pg_temp.tables_with_rows_for('00000000-0000-0000-0000-00000000000a'), null, 'before: A has rows across the member tables');
create temp table b_before as select pg_temp.row_counts_for('00000000-0000-0000-0000-00000000000b') as counts;

-- ---- Who may run it --------------------------------------------------------------------------------
select ok(not has_function_privilege('anon', 'public.delete_account(uuid)', 'EXECUTE'), 'anon cannot run delete_account');
select ok(not has_function_privilege('authenticated', 'public.delete_account(uuid)', 'EXECUTE'), 'members cannot run delete_account');
select ok(has_function_privilege('service_role', 'public.delete_account(uuid)', 'EXECUTE'), 'the service role can');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
set local role authenticated;
select throws_ok($$select public.delete_account('00000000-0000-0000-0000-00000000000a')$$, '42501', null, 'B cannot delete A');
select throws_ok($$select public.delete_account('00000000-0000-0000-0000-00000000000b')$$, '42501', null, 'B cannot call it even for herself (only through the Edge Function)');
reset role;

select throws_ok($$select public.delete_account(null)$$, 'P0002', null, 'a missing target is refused');

-- ---- Delete A (as the Edge Function does, with the service role) ---------------------------------
set local role service_role;
select isnt(public.delete_account('00000000-0000-0000-0000-00000000000a'), null, 'delete_account returns a reference');
reset role;

select is(pg_temp.tables_with_rows_for('00000000-0000-0000-0000-00000000000a'), null, 'after: no table holds a row for A');
select is((select count(*)::int from auth.users where id = '00000000-0000-0000-0000-00000000000a'), 0, 'her auth user is gone');
select is(
  (select count(*)::int from public.reactions where target_id in ('40000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000a1', '50000000-0000-0000-0000-0000000000b1'))
  + (select count(*)::int from public.reports where target_id in ('40000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a'))
  + (select count(*)::int from public.reminders where target_id = 'c0000000-0000-0000-0000-0000000000a1'),
  0,
  'reactions and reports on her posts, her replies and her, and her Care reminders, are gone'
);

-- B loses only what lived on A's content: her reply under A's post, and her reactions on A's post,
-- A's reply and her own reply under A's post. Everything else of B's is unchanged.
select is(
  pg_temp.row_counts_for('00000000-0000-0000-0000-00000000000b'),
  (select counts || jsonb_build_object(
     'comments.author_id', (counts ->> 'comments.author_id')::int - 1,
     'reactions.member_id', (counts ->> 'reactions.member_id')::int - 3,
     'reports.reporter_id', (counts ->> 'reports.reporter_id')::int - 2,
     'blocks.blocker_id', (counts ->> 'blocks.blocker_id')::int - 1,
     'blocks.blocked_id', (counts ->> 'blocks.blocked_id')::int - 1)
   from b_before),
  'B keeps all her own data except what pointed at A or lived under A''s post'
);
select is((select count(*)::int from public.posts where id = '40000000-0000-0000-0000-0000000000b1'), 1, 'B''s post is untouched');

select is((select count(*)::int from public.account_deletions), 1, 'one audit row, with only an id and a time');

select * from finish();
rollback;
