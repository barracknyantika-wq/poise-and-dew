-- my_access (task 1.6): the app's view of her plan and the Lounge and Care gates.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

-- E on Essential, M on Member, P on Pro.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'my_access.e@example.test'),
  ('00000000-0000-0000-0000-0000000000a1', 'my_access.m@example.test'),
  ('00000000-0000-0000-0000-0000000000b1', 'my_access.p@example.test');
insert into public.subscriptions (member_id, plan_key, status, channel, current_period_end) values
  ('00000000-0000-0000-0000-0000000000a1', 'member', 'active', 'mpesa', now() + interval '30 days'),
  ('00000000-0000-0000-0000-0000000000b1', 'pro', 'active', 'card', now() + interval '30 days');
insert into public.nicknames (member_id, nickname) values
  ('00000000-0000-0000-0000-0000000000b1', 'PetalGlow7');
insert into public.consents (member_id, kind, granted, wording_version) values
  ('00000000-0000-0000-0000-0000000000b1', 'community_rules', true, 'community-rules-v1'),
  ('00000000-0000-0000-0000-0000000000b1', 'care', true, 'care-v1');

-- Signed out: refused.
set local role anon;
select throws_ok($$select public.my_access()$$, '42501', null, 'anon cannot call my_access');
reset role;

-- Flags off (as seeded).
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1"}', true);
set local role authenticated;
select is(public.my_access() ->> 'circles_flag', 'false', 'flags off: circles_flag false');
select is(public.my_access() ->> 'can_use_circles', 'false', 'flags off: even Pro cannot use circles');
reset role;

update public.feature_flags set enabled = true where key in ('circles', 'care');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e1"}', true);
set local role authenticated;
select is(public.my_access() ->> 'plan', 'essential', 'Essential: plan essential');
select is(public.my_access() ->> 'can_use_circles', 'false', 'Essential: no Lounge');
select is(public.my_access() -> 'nickname', 'null'::jsonb, 'Essential: no nickname yet');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1"}', true);
set local role authenticated;
select is(public.my_access() ->> 'plan', 'member', 'Member: plan member');
select is(public.my_access() ->> 'can_use_circles', 'true', 'Member: Lounge open');
select is(public.my_access() ->> 'can_add_care', 'false', 'Member: no Care');
select is(public.my_access() ->> 'rules_accepted', 'false', 'Member: rules not yet accepted');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1"}', true);
set local role authenticated;
select is(public.my_access() ->> 'can_add_care', 'true', 'Pro with consent: Care open');
select is(
  public.my_access(),
  jsonb_build_object('plan', 'pro', 'circles_flag', true, 'care_flag', true, 'can_use_circles', true,
    'can_add_care', true, 'rules_accepted', true, 'care_consent', true, 'nickname', 'PetalGlow7'),
  'Pro: the whole answer, about herself only'
);
reset role;

-- Another member's answer never includes P's data.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1"}', true);
set local role authenticated;
select is(public.my_access() -> 'nickname', 'null'::jsonb, 'M does not see P''s nickname');
select throws_ok($$select public.my_access('00000000-0000-0000-0000-0000000000b1'::uuid)$$, '42883', null, 'there is no way to ask about someone else');
reset role;

select * from finish();
rollback;
