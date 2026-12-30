-- Circles: access (flag, plan, grace, suspension), circle isolation, nicknames, word filter,
-- blocks, reports (1 vs 3), moderation, leaving a circle.
begin;
create extension if not exists pgtap with schema extensions;

select plan(57);

-- ---- Cast ------------------------------------------------------------------------------------
-- A Amara (Hair), B (Nails), C (Hair, will be blocked by A), D (Hair, her post gets reported),
-- R1 R2 R3 (Hair, reporters), F (free plan), G (paid, new, no nickname yet),
-- L (Hair, plan ended 4 days ago), Q (Hair, plan ended 2 days ago), admin.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'circles.a@example.test', '{"display_name":"Amara"}'),
  ('00000000-0000-0000-0000-00000000000b', 'circles.b@example.test', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'circles.c@example.test', '{}'),
  ('00000000-0000-0000-0000-00000000000d', 'circles.d@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000000e1', 'circles.r1@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000000e2', 'circles.r2@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000000e3', 'circles.r3@example.test', '{}'),
  ('00000000-0000-0000-0000-00000000000f', 'circles.f@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000009', 'circles.g@example.test', '{"display_name":"Grace Wanjiru"}'),
  ('00000000-0000-0000-0000-000000000011', 'circles.l@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000012', 'circles.q@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000000ad', 'circles.admin@example.test', '{}');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000000ad', 'owner');

-- Paid plans (as the webhook would write them); F stays on Essential.
insert into public.subscriptions (member_id, plan_key, status, current_period_end)
select u, 'member', 'active', now() + interval '30 days'
from unnest(array[
  '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b',
  '00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000d',
  '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2',
  '00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-000000000009'
]::uuid[]) as u;
insert into public.subscriptions (member_id, plan_key, status, current_period_end) values
  ('00000000-0000-0000-0000-000000000011', 'member', 'active', now() - interval '4 days'),
  ('00000000-0000-0000-0000-000000000012', 'member', 'active', now() - interval '2 days');

-- Nicknames, rules accepted, memberships and content (set up as the database owner).
insert into public.nicknames (member_id, nickname) values
  ('00000000-0000-0000-0000-00000000000a', 'CirGlow'), ('00000000-0000-0000-0000-00000000000b', 'CirNails'),
  ('00000000-0000-0000-0000-00000000000c', 'CirCurly'), ('00000000-0000-0000-0000-00000000000d', 'CirDew'),
  ('00000000-0000-0000-0000-0000000000e1', 'CirRep1'), ('00000000-0000-0000-0000-0000000000e2', 'CirRep2'),
  ('00000000-0000-0000-0000-0000000000e3', 'CirRep3'), ('00000000-0000-0000-0000-000000000011', 'CirLapsed'),
  ('00000000-0000-0000-0000-000000000012', 'CirGrace');
insert into public.consents (member_id, kind, granted, wording_version)
select member_id, 'community_rules', true, 'v1' from public.nicknames
where member_id::text like '00000000-0000-0000-0000-%';
-- Members the database already had in Hair (the dev seed adds some), so counts below are this file's own.
create temp table hair_before on commit drop as
select count(*)::int as n from public.circle_members where circle_id = (select id from public.circles where slug = 'hair');
grant select on hair_before to authenticated;
insert into public.circle_members (circle_id, member_id)
select (select id from public.circles where slug = 'hair'), m
from unnest(array[
  '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c',
  '00000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e3',
  '00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000012'
]::uuid[]) as m;
insert into public.circle_members (circle_id, member_id)
values ((select id from public.circles where slug = 'nails'), '00000000-0000-0000-0000-00000000000b');

insert into public.posts (id, circle_id, author_id, body) values
  ('40000000-0000-0000-0000-00000000000b', (select id from public.circles where slug = 'nails'), '00000000-0000-0000-0000-00000000000b', 'Gel nails: how long do yours last?'),
  ('40000000-0000-0000-0000-00000000000c', (select id from public.circles where slug = 'hair'), '00000000-0000-0000-0000-00000000000c', 'LOC or LCO for 4C hair?'),
  ('40000000-0000-0000-0000-00000000000d', (select id from public.circles where slug = 'hair'), '00000000-0000-0000-0000-00000000000d', 'My wash day in three steps.'),
  ('40000000-0000-0000-0000-000000000011', (select id from public.circles where slug = 'hair'), '00000000-0000-0000-0000-000000000011', 'Satin bonnets changed everything.');
insert into public.comments (id, post_id, author_id, body) values
  ('50000000-0000-0000-0000-00000000000b', '40000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'Mine last two weeks.'),
  ('50000000-0000-0000-0000-0000000000e1', '40000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000e1', 'Same here!');
insert into public.moderation_terms (term) values ('badword');

-- ---- With the circles flag off, nobody gets in ------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select is((select count(*)::int from public.circles), 0, 'flag off: no circles for a paid member');
select is((select count(*)::int from public.posts), 0, 'flag off: no posts');
select throws_ok($$insert into public.posts (circle_id, body) values ((select id from public.circles where slug = 'hair'), 'hello')$$, '42501', null, 'flag off: cannot post');
reset role;
select set_config('request.jwt.claims', '', true);
update public.feature_flags set enabled = true where key = 'circles';

-- ---- A free member is kept out ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000f"}', true);
set local role authenticated;
select is((select count(*)::int from public.circles), 0, 'a free member sees no circles');
select is((select count(*)::int from public.posts), 0, 'a free member reads no posts');
reset role;

-- ---- A (Hair) and circle isolation -----------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select is((select count(*)::int from public.circles), 5, 'a paid member sees the five system circles');
select is((select count(*)::int from public.circle_members), 1, 'she sees only her own membership');
select is(public.circle_member_count((select id from public.circles where slug = 'hair')) - (select n from hair_before), 8, 'member counts come from the function');
select is((select count(*)::int from public.posts where circle_id = (select id from public.circles where slug = 'nails')), 0, 'a Hair member cannot read posts in Nails');
select is((select count(*)::int from public.comments where post_id = '40000000-0000-0000-0000-00000000000b'), 0, 'nor the comments in Nails');
select throws_ok($$insert into public.posts (circle_id, body) values ((select id from public.circles where slug = 'nails'), 'hi nails')$$, '42501', null, 'she cannot post into a circle she has not joined');
select throws_ok($$insert into public.comments (post_id, body) values ('40000000-0000-0000-0000-00000000000b', 'hi')$$, '42501', null, 'she cannot reply in a circle she has not joined');
select lives_ok($$insert into public.posts (circle_id, body) values ((select id from public.circles where slug = 'hair'), 'Hello Hair circle')$$, 'she posts in her own circle');
select is((select count(*)::int from public.posts where circle_id = (select id from public.circles where slug = 'hair') and author_id::text like '00000000-0000-0000-0000-%'), 4, 'she reads the Hair feed');
select is((select count(*)::int from public.posts where circle_id <> (select id from public.circles where slug = 'hair')), 0, 'a feed filtered to her circle never returns rows from another circle');
select is((select count(*)::int from public.comments where author_id::text like '00000000-0000-0000-0000-%'), 1, 'she reads only comments in her circle');
select throws_ok($$update public.posts set circle_id = (select id from public.circles where slug = 'everyone') where author_id = auth.uid()$$, '42501', null, 'she cannot move her post to another circle');
select lives_ok($$insert into public.reactions (target_type, target_id, kind) values ('post', '40000000-0000-0000-0000-000000000011', 'heart')$$, 'she reacts to a post in her circle');
select throws_ok($$insert into public.posts (circle_id, body) values ((select id from public.circles where slug = 'hair'), 'this is a badword here')$$, 'PD006', null, 'the word filter stops a post before it is saved');
select is((select count(*)::int from public.moderation_actions), 0, 'members cannot read the moderation log');
select throws_ok($$select public.moderate('post', '40000000-0000-0000-0000-00000000000c', 'remove')$$, '42501', null, 'members cannot moderate');
reset role;

select set_config('request.jwt.claims', '', true);
select throws_ok($$update public.posts set circle_id = (select id from public.circles where slug = 'everyone') where id = '40000000-0000-0000-0000-00000000000c'$$, 'PD005', null, 'not even the server can move a post');

-- ---- Nicknames and joining (G) ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000009"}', true);
set local role authenticated;
select throws_ok($$insert into public.circle_members (circle_id) values ((select id from public.circles where slug = 'skin'))$$, '42501', null, 'joining needs a nickname first');
select throws_ok($$insert into public.nicknames (nickname) values ('cirglow')$$, '23505', null, 'nicknames are unique in any letter case');
select throws_ok($$insert into public.nicknames (nickname) values ('GraceW')$$, 'PD004', null, 'a nickname cannot contain her real name');
select lives_ok($$insert into public.nicknames (nickname) values ('CirMorningDew')$$, 'she chooses a nickname');
select throws_ok($$update public.nicknames set nickname = 'CirEveningDew'$$, 'PD003', null, 'she cannot change it again within 30 days');
select throws_ok($$insert into public.circle_members (circle_id) values ((select id from public.circles where slug = 'skin'))$$, '42501', null, 'joining needs the community rules accepted');
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('community_rules', true, 'v1')$$, 'she accepts the community rules');
select lives_ok($$insert into public.circle_members (circle_id) values ((select id from public.circles where slug = 'skin'))$$, 'now she can join');
reset role;
select set_config('request.jwt.claims', '', true);
update public.nicknames set changed_at = now() - interval '31 days' where member_id = '00000000-0000-0000-0000-000000000009';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000009"}', true);
set local role authenticated;
select lives_ok($$update public.nicknames set nickname = 'CirEveningDew'$$, 'after 30 days she can change it');
reset role;

-- ---- Blocks work both ways -------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select lives_ok($$insert into public.blocks (blocked_id) values ('00000000-0000-0000-0000-00000000000c')$$, 'A blocks C');
select is((select count(*)::int from public.posts where author_id = '00000000-0000-0000-0000-00000000000c'), 0, 'C''s posts disappear for A');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000c"}', true);
set local role authenticated;
select is((select count(*)::int from public.posts where author_id = '00000000-0000-0000-0000-00000000000a'), 0, 'A''s posts disappear for C too');
select is((select count(*)::int from public.blocks), 0, 'C cannot see that she is blocked');
reset role;

-- ---- Reports: one hides for the reporter only, three distinct hide for everyone ---------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e1"}', true);
set local role authenticated;
select lives_ok($$insert into public.reports (target_type, target_id, reason) values ('post', '40000000-0000-0000-0000-00000000000d', 'spam')$$, 'R1 reports D''s post');
select is((select count(*)::int from public.posts where id = '40000000-0000-0000-0000-00000000000d'), 0, 'it disappears for R1 at once');
select throws_ok($$insert into public.reports (target_type, target_id, reason) values ('post', '40000000-0000-0000-0000-00000000000d', 'spam')$$, null, null, 'the same member cannot report twice');
select is((select count(*)::int from public.reports where target_id = '40000000-0000-0000-0000-00000000000d'), 1, 'her report counts once');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select is((select count(*)::int from public.posts where id = '40000000-0000-0000-0000-00000000000d'), 1, 'one report does not hide it for others');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e2"}', true);
set local role authenticated;
select lives_ok($$insert into public.reports (target_type, target_id, reason) values ('post', '40000000-0000-0000-0000-00000000000d', 'spam')$$, 'R2 reports it');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select status from public.posts where id = '40000000-0000-0000-0000-00000000000d'), 'published', 'two reports do not hide it');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e3"}', true);
set local role authenticated;
select lives_ok($$insert into public.reports (target_type, target_id, reason) values ('post', '40000000-0000-0000-0000-00000000000d', 'spam')$$, 'R3 reports it');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select is((select count(*)::int from public.posts where id = '40000000-0000-0000-0000-00000000000d'), 0, 'after three different members report it, it is hidden for everyone');
reset role;

-- ---- The admin reviews ------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad"}', true);
set local role authenticated;
select is((select status from public.posts where id = '40000000-0000-0000-0000-00000000000d'), 'pending_review', 'the admin sees it waiting for review');
select lives_ok($$select public.moderate('post', '40000000-0000-0000-0000-00000000000d', 'restore', 'Not spam')$$, 'the admin restores it');
select is((select count(*)::int from public.reports where target_id = '40000000-0000-0000-0000-00000000000d' and status = 'open'), 0, 'its reports are resolved');
select lives_ok($$select public.moderate('member', '00000000-0000-0000-0000-0000000000e3', 'suspend', 'Testing', 7)$$, 'the admin suspends R3');
select is((select count(*)::int from public.moderation_actions where target_id in ('40000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-0000000000e3')), 2, 'every action is logged');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select is((select count(*)::int from public.posts where id = '40000000-0000-0000-0000-00000000000d'), 1, 'the restored post is back for others');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e3"}', true);
set local role authenticated;
select throws_ok($$insert into public.posts (circle_id, body) values ((select id from public.circles where slug = 'hair'), 'still here?')$$, '42501', null, 'a suspended member cannot post');
reset role;

-- ---- Leaving a circle removes access at once; her posts stay ---------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d"}', true);
set local role authenticated;
select lives_ok($$delete from public.circle_members where circle_id = (select id from public.circles where slug = 'hair')$$, 'D leaves Hair');
select is((select count(*)::int from public.posts), 0, 'she reads nothing there from that moment');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select is((select count(*)::int from public.posts where author_id = '00000000-0000-0000-0000-00000000000d'), 1, 'her old post stays for the circle');
reset role;

-- ---- Lapsed plans: 3 day grace, then out; her posts stay -------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000012"}', true);
set local role authenticated;
select is((select count(*)::int from public.circles), 5, 'two days after her plan ended she still has Circles (grace)');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000011"}', true);
set local role authenticated;
select is((select count(*)::int from public.posts), 0, 'four days after her plan ended she loses Circles');
reset role;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select is((select count(*)::int from public.posts where author_id = '00000000-0000-0000-0000-000000000011'), 1, 'the lapsed member''s posts stay visible under her nickname');
reset role;

select * from finish();
rollback;
