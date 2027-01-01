-- Function exposure: nothing in public is callable by anon, RLS helpers live in private (not
-- exposed by the API), definer functions pin search_path, and the three real RPCs still work
-- for the right caller only.
begin;
create extension if not exists pgtap with schema extensions;

select plan(21);

-- ---- Catalogue checks ---------------------------------------------------------------------------
select is(
  (select string_agg(p.proname, ', ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')),
  null,
  'anon can execute no function in public'
);

-- The advisor's rule, as a loop: any security definer function in public that anon can run fails.
select is(
  (select string_agg(p.proname, ', ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'EXECUTE')),
  null,
  'no security definer function in public is executable by anon'
);

select is(
  (select string_agg(p.proname, ', ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'EXECUTE')),
  'answer_trivia, circle_member_count, lounge_authors, moderate, my_access, reminder_respects_quiet_hours, remove_avatar, restore_avatar',
  'signed-in members can execute only the app RPCs and the quiet-hours rule in public'
);

select is(
  (select string_agg(h, ', ' order by h)
   from unnest(array['active_plan', 'can_add_care', 'can_use_circles', 'feature_enabled', 'has_consent',
                     'is_admin', 'is_circle_member', 'plan_allows', 'trivia_tier_allowed']) as h
   where exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and p.proname = h)),
  null,
  'none of the nine RLS helpers exists in public'
);

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname in ('active_plan', 'can_add_care', 'can_use_circles',
     'feature_enabled', 'has_consent', 'is_admin', 'is_circle_member', 'plan_allows', 'trivia_tier_allowed')),
  9,
  'all nine helpers are in private'
);

select ok(not has_schema_privilege('anon', 'private', 'USAGE'), 'anon has no usage on the private schema');

select is(
  (select string_agg(p.proname, ', ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'EXECUTE')),
  null,
  'anon can execute no function in private'
);

select is(
  (select string_agg(n.nspname || '.' || p.proname, ', ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private') and p.prosecdef
     and not coalesce(p.proconfig @> array['search_path=""'], false)),
  null,
  'every security definer function in public and private sets search_path to empty'
);

select is(
  (select string_agg(n.nspname || '.' || p.proname, ', ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'private')
     and p.prosrc ~ 'public\.(active_plan|can_add_care|can_use_circles|feature_enabled|has_consent|is_admin|is_circle_member|plan_allows|trivia_tier_allowed)\('),
  null,
  'no function body calls a helper through public'
);

select is(
  (select string_agg(tablename || ': ' || policyname, ', ')
   from pg_policies
   where coalesce(qual, '') || coalesce(with_check, '')
     ~ 'public\.(active_plan|can_add_care|can_use_circles|feature_enabled|has_consent|is_admin|is_circle_member|plan_allows|trivia_tier_allowed)\('),
  null,
  'every policy uses the private helpers'
);

-- ---- As callers ---------------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'function_exposure.a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'function_exposure.b@example.test'),
  ('00000000-0000-0000-0000-0000000000ad', 'function_exposure.admin@example.test');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000000ad', 'owner');
insert into public.subscriptions (member_id, plan_key, status, channel, current_period_end) values
  ('00000000-0000-0000-0000-00000000000a', 'member', 'active', 'mpesa', now() + interval '30 days');
update public.feature_flags set enabled = true where key in ('circles', 'trivia');
insert into public.trivia_questions (id, slug, sort_order, prompt, options, feedback, nudge, tier) values
  ('61000000-0000-0000-0000-000000000001', 'exposure-q', 999, 'Question', '["Often", "Never"]'::jsonb,
   '["Lovely.", "Try it."]'::jsonb, 'Insight', 'free');

set local role anon;
select throws_ok($$select public.circle_member_count((select id from public.circles limit 1))$$, '42501', null, 'anon cannot call circle_member_count');
select throws_ok($$select private.is_admin()$$, '42501', null, 'anon cannot reach private helpers');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select throws_ok($$select public.is_admin()$$, '42883', null, 'a member cannot call is_admin through public (it is not there)');
select throws_ok($$select public.active_plan('00000000-0000-0000-0000-00000000000a')$$, '42883', null, 'a member cannot call active_plan through public');
select is((select feedback from public.answer_trivia('61000000-0000-0000-0000-000000000001', 1)), 'Try it.', 'answer_trivia works for a member');
select ok(public.circle_member_count((select id from public.circles where slug = 'hair')) >= 0, 'circle_member_count returns a count to a member with Circles access');
select throws_ok($$select public.moderate('member', '00000000-0000-0000-0000-00000000000b', 'dismiss')$$, '42501', null, 'moderate fails for a non-admin');
select is(private.active_plan('00000000-0000-0000-0000-00000000000b'), null, 'a member cannot read another member''s plan');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
set local role authenticated;
select is(public.circle_member_count((select id from public.circles where slug = 'hair')), null, 'without Circles access the count is withheld');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad"}', true);
set local role authenticated;
select lives_ok($$select public.moderate('member', '00000000-0000-0000-0000-00000000000b', 'dismiss')$$, 'moderate works for an admin');
reset role;
select is((select count(*)::int from public.moderation_actions where target_id = '00000000-0000-0000-0000-00000000000b'), 1, 'the admin''s action is logged');

select * from finish();
rollback;
