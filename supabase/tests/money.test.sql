-- Money: plans, subscriptions, payments and active_plan() with the 3 day grace.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'money.a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'money.b@example.test');

-- As the service role would after a verified webhook: A has a Member plan and a payment.
insert into public.subscriptions (member_id, plan_key, status, channel, current_period_end)
values ('00000000-0000-0000-0000-00000000000a', 'member', 'active', 'mpesa', now() + interval '20 days');
insert into public.payments (reference, member_id, plan_key, amount_kes, channel, status, raw_payload, paid_at)
values ('ref-a-1', '00000000-0000-0000-0000-00000000000a', 'member', 1, 'mpesa', 'success', '{"event":"charge.success"}', now());

select is((select max_routine_steps from public.plans where key = 'essential'), 6, 'Essential allows 6 routine steps');
select is((select max_visits_per_month from public.plans where key = 'essential'), 4, 'Essential allows 4 visits a month');
select is((select count(*)::int from public.plans where price_kes_monthly is null), 3, 'prices stay empty until set');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select is(private.active_plan('00000000-0000-0000-0000-00000000000a'), 'member', 'A is on Member');
select is((select count(*)::int from public.payments), 1, 'A reads her own payment');
select throws_ok($$select raw_payload from public.payments$$, '42501', null, 'the raw webhook payload is not readable');
select throws_ok($$insert into public.payments (reference, member_id, plan_key, amount_kes, status) values ('fake', '00000000-0000-0000-0000-00000000000a', 'pro', 0, 'success')$$, '42501', null, 'a member cannot write a payment');
select throws_ok($$update public.payments set status = 'success'$$, '42501', null, 'a member cannot change a payment status');
select throws_ok($$insert into public.subscriptions (member_id, plan_key, status, current_period_end) values ('00000000-0000-0000-0000-00000000000a', 'pro', 'active', now() + interval '1 year')$$, '42501', null, 'a member cannot give herself a subscription');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
set local role authenticated;
select is((select count(*)::int from public.payments), 0, 'B cannot read A''s payments');
select is(private.active_plan('00000000-0000-0000-0000-00000000000a'), null, 'B cannot look up A''s plan');
select is(private.active_plan('00000000-0000-0000-0000-00000000000b'), 'essential', 'without a subscription B is on Essential');
reset role;

-- Grace: 2 days after the period ended she keeps the plan, after 4 days she does not.
-- (Server context: no member JWT, like the service role.)
select set_config('request.jwt.claims', '', true);
update public.subscriptions set current_period_end = now() - interval '2 days';
select is(private.active_plan('00000000-0000-0000-0000-00000000000a'), 'member', 'within the 3 day grace the plan still counts');
update public.subscriptions set current_period_end = now() - interval '4 days';
select is(private.active_plan('00000000-0000-0000-0000-00000000000a'), 'essential', 'after the grace she is back on Essential');

select * from finish();
rollback;
