-- Planner: isolation, free plan limits (6 routine steps, 4 visits a month), reminders, rebooking.
begin;
create extension if not exists pgtap with schema extensions;

select plan(28);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'planner.a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'planner.b@example.test'),
  ('00000000-0000-0000-0000-0000000000ad', 'planner.admin@example.test');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000000ad', 'owner');

-- ---- A on Essential --------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;

select lives_ok($$insert into public.routines (id, part, name) values ('10000000-0000-0000-0000-0000000000a1', 'morning', 'Morning')$$, 'A creates a routine');
select lives_ok($$insert into public.routine_steps (id, routine_id, name) select ('20000000-0000-0000-0000-00000000000' || g)::uuid, '10000000-0000-0000-0000-0000000000a1', 'Step ' || g from generate_series(1, 6) g$$, 'Essential: 6 steps are allowed');
select is(private.plan_allows('routine_step'), false, 'plan_allows reports the step limit');
select throws_ok($$insert into public.routine_steps (routine_id, name) values ('10000000-0000-0000-0000-0000000000a1', 'Step 7')$$, 'PD001', null, 'Essential: the 7th step is refused');
select lives_ok($$insert into public.routine_steps (id, routine_id, name, active) values ('20000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-0000000000a1', 'Paused', false)$$, 'an inactive step does not count');
select throws_ok($$update public.routine_steps set active = true where id = '20000000-0000-0000-0000-000000000007'$$, 'PD001', null, 'switching it on would be the 7th active step');

select lives_ok($$insert into public.visits (service, starts_at) select 'Visit ' || g, ('2027-02-0' || g || 'T09:00:00+03:00')::timestamptz from generate_series(1, 4) g$$, 'Essential: 4 visits in February are allowed');
select throws_ok($$insert into public.visits (service, starts_at) values ('Visit 5', '2027-02-20T09:00:00+03:00')$$, 'PD002', null, 'Essential: the 5th visit in February is refused');
select lives_ok($$insert into public.visits (service, starts_at, status) values ('Cancelled', '2027-02-21T09:00:00+03:00', 'cancelled')$$, 'a cancelled visit does not count');
select lives_ok($$insert into public.visits (id, service, starts_at) values ('30000000-0000-0000-0000-0000000000a1', 'Late night', '2027-02-28T22:30:00Z')$$, 'the month is counted in her timezone (22:30 UTC on 28 Feb is 1 March in Nairobi)');
select throws_ok($$update public.visits set starts_at = '2027-02-15T09:00:00+03:00' where id = '30000000-0000-0000-0000-0000000000a1'$$, 'PD002', null, 'moving a visit into a full month is refused');
select lives_ok($$insert into public.routine_logs (step_id, log_date) values ('20000000-0000-0000-0000-000000000001', '2027-02-01')$$, 'A ticks her own step');
select throws_ok($$insert into public.reminders (member_id, target_type, target_id, occurrence_date, fire_at) values ('00000000-0000-0000-0000-00000000000a', 'visit', gen_random_uuid(), current_date, now())$$, '42501', null, 'a member cannot write reminders');
select throws_ok($$insert into public.rebooking_intervals (service_type, label, interval_days) values ('facial', 'Facial', 28)$$, '42501', null, 'a member cannot edit rebooking intervals');
reset role;

-- ---- A upgrades to Member (as the webhook would) ---------------------------------------------
select set_config('request.jwt.claims', '', true);
insert into public.subscriptions (member_id, plan_key, status, current_period_end)
values ('00000000-0000-0000-0000-00000000000a', 'member', 'active', now() + interval '30 days');
insert into public.reminders (member_id, target_type, target_id, offset_minutes, occurrence_date, fire_at)
values ('00000000-0000-0000-0000-00000000000a', 'visit', '30000000-0000-0000-0000-0000000000a1', 60, '2027-03-01', '2027-02-28T21:30:00Z')
-- Task 1.13: the visit trigger already wrote this row.
on conflict do nothing;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select lives_ok($$insert into public.routine_steps (routine_id, name) values ('10000000-0000-0000-0000-0000000000a1', 'Step 7')$$, 'Member: the 7th step is allowed');
select lives_ok($$insert into public.visits (service, starts_at) values ('Visit 5', '2027-02-20T09:00:00+03:00')$$, 'Member: a 5th visit in February is allowed');
select ok((select count(*)::int from public.reminders) >= 1, 'A reads her own reminders');
reset role;

-- ---- B cannot read or change A ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
set local role authenticated;
select is((select count(*)::int from public.visits), 0, 'B cannot read A''s visits');
select is((select count(*)::int from public.routines), 0, 'B cannot read A''s routines');
select is((select count(*)::int from public.routine_steps), 0, 'B cannot read A''s steps');
select is((select count(*)::int from public.routine_logs), 0, 'B cannot read A''s logs');
select is((select count(*)::int from public.reminders), 0, 'B cannot read A''s reminders');
select throws_ok($$insert into public.routine_steps (routine_id, name) values ('10000000-0000-0000-0000-0000000000a1', 'Sneaky')$$, '42501', null, 'B cannot add a step to A''s routine');
select throws_ok($$insert into public.routine_logs (step_id, log_date) values ('20000000-0000-0000-0000-000000000002', '2027-02-01')$$, '42501', null, 'B cannot tick A''s step');
select lives_ok($$update public.visits set service = 'Hacked'; delete from public.routines$$, 'B''s update and delete match none of A''s rows');
reset role;

select set_config('request.jwt.claims', '', true);
select is((select count(*)::int from public.visits where service = 'Hacked'), 0, 'A''s visits are unchanged');
select is((select count(*)::int from public.routines where member_id = '00000000-0000-0000-0000-00000000000a'), 1, 'A''s routine still exists');

-- ---- Admin edits rebooking intervals ----------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad"}', true);
set local role authenticated;
select lives_ok($$insert into public.rebooking_intervals (service_type, label, interval_days) values ('facial', 'Facial', 28)$$, 'an admin adds a rebooking interval');
reset role;

select * from finish();
rollback;
