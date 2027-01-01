-- Lounge photos (task 1.12): who may see whose profile photo, the Lounge author projection,
-- photo reports (three hide it), restore and remove for staff, and the new profile columns.
-- One transaction that rolls back, with ids unique to this file, so the seed baseline is unchanged.
begin;
create extension if not exists pgtap with schema extensions;

select plan(43);

-- ---- Cast ------------------------------------------------------------------------------------------
-- O1 visible photo, O2 no public consent, O3 switch off, O4 removed, O5 blocked by V, O6 reported.
-- V viewer (Hair), N paid but only in Nails, E on Essential, R1 R2 R3 reporters (Hair),
-- U paid, Nails only, with a post V cannot see. S staff.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000b1c01', 'lph.01@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c02', 'lph.02@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c03', 'lph.03@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c04', 'lph.04@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c05', 'lph.05@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c06', 'lph.06@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c10', 'lph.10@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c11', 'lph.11@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c12', 'lph.12@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c21', 'lph.21@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c22', 'lph.22@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c23', 'lph.23@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c30', 'lph.30@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000b1c40', 'lph.40@example.test', '{}');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000b1c30', 'staff');
update public.feature_flags set enabled = true where key = 'circles';
insert into public.subscriptions (member_id, plan_key, status, current_period_end)
select m, 'member', 'active', now() + interval '30 days'
from unnest(array['00000000-0000-0000-0000-0000000b1c10', '00000000-0000-0000-0000-0000000b1c11', '00000000-0000-0000-0000-0000000b1c21', '00000000-0000-0000-0000-0000000b1c22', '00000000-0000-0000-0000-0000000b1c23', '00000000-0000-0000-0000-0000000b1c40', '00000000-0000-0000-0000-0000000b1c01', '00000000-0000-0000-0000-0000000b1c02', '00000000-0000-0000-0000-0000000b1c03', '00000000-0000-0000-0000-0000000b1c04', '00000000-0000-0000-0000-0000000b1c05', '00000000-0000-0000-0000-0000000b1c06']::uuid[]) as m;
insert into public.nicknames (member_id, nickname) values
  ('00000000-0000-0000-0000-0000000b1c01', 'Lph01'),
  ('00000000-0000-0000-0000-0000000b1c02', 'Lph02'),
  ('00000000-0000-0000-0000-0000000b1c03', 'Lph03'),
  ('00000000-0000-0000-0000-0000000b1c04', 'Lph04'),
  ('00000000-0000-0000-0000-0000000b1c05', 'Lph05'),
  ('00000000-0000-0000-0000-0000000b1c06', 'Lph06'),
  ('00000000-0000-0000-0000-0000000b1c10', 'Lph10'),
  ('00000000-0000-0000-0000-0000000b1c11', 'Lph11'),
  ('00000000-0000-0000-0000-0000000b1c12', 'Lph12'),
  ('00000000-0000-0000-0000-0000000b1c21', 'Lph21'),
  ('00000000-0000-0000-0000-0000000b1c22', 'Lph22'),
  ('00000000-0000-0000-0000-0000000b1c23', 'Lph23'),
  ('00000000-0000-0000-0000-0000000b1c40', 'Lph40');
insert into public.consents (member_id, kind, granted, wording_version)
select m, 'community_rules', true, 'v1' from unnest(array['00000000-0000-0000-0000-0000000b1c01', '00000000-0000-0000-0000-0000000b1c02', '00000000-0000-0000-0000-0000000b1c03', '00000000-0000-0000-0000-0000000b1c04', '00000000-0000-0000-0000-0000000b1c05', '00000000-0000-0000-0000-0000000b1c06', '00000000-0000-0000-0000-0000000b1c10', '00000000-0000-0000-0000-0000000b1c11', '00000000-0000-0000-0000-0000000b1c12', '00000000-0000-0000-0000-0000000b1c21', '00000000-0000-0000-0000-0000000b1c22', '00000000-0000-0000-0000-0000000b1c23', '00000000-0000-0000-0000-0000000b1c40']::uuid[]) as m;
insert into public.circle_members (circle_id, member_id)
select (select id from public.circles where slug = 'hair'), m
from unnest(array['00000000-0000-0000-0000-0000000b1c01', '00000000-0000-0000-0000-0000000b1c02', '00000000-0000-0000-0000-0000000b1c03', '00000000-0000-0000-0000-0000000b1c04', '00000000-0000-0000-0000-0000000b1c05', '00000000-0000-0000-0000-0000000b1c06', '00000000-0000-0000-0000-0000000b1c10', '00000000-0000-0000-0000-0000000b1c12', '00000000-0000-0000-0000-0000000b1c21', '00000000-0000-0000-0000-0000000b1c22', '00000000-0000-0000-0000-0000000b1c23']::uuid[]) as m;
insert into public.circle_members (circle_id, member_id)
select (select id from public.circles where slug = 'nails'), m
from unnest(array['00000000-0000-0000-0000-0000000b1c11', '00000000-0000-0000-0000-0000000b1c40']::uuid[]) as m;
insert into public.posts (circle_id, author_id, body)
select (select id from public.circles where slug = 'hair'), m, 'Wash day notes.'
from unnest(array['00000000-0000-0000-0000-0000000b1c01', '00000000-0000-0000-0000-0000000b1c02', '00000000-0000-0000-0000-0000000b1c03', '00000000-0000-0000-0000-0000000b1c04', '00000000-0000-0000-0000-0000000b1c05', '00000000-0000-0000-0000-0000000b1c06']::uuid[]) as m;
insert into public.posts (circle_id, author_id, body) values ((select id from public.circles where slug = 'nails'), '00000000-0000-0000-0000-0000000b1c40', 'Gel or acrylic?');

-- Each owner uploads her own photo, as the app does: rules consent, the file, then the profile.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c01","role":"authenticated"}', true);
set local role authenticated;
insert into public.consents (kind, granted, wording_version) values ('profile_photo_rules', true, 'photo-rules-v2');
insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000b1c01/avatar.jpg');
update public.profiles set avatar_path = '00000000-0000-0000-0000-0000000b1c01/avatar.jpg', avatar_status = 'active' where id = '00000000-0000-0000-0000-0000000b1c01';
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c02","role":"authenticated"}', true);
set local role authenticated;
insert into public.consents (kind, granted, wording_version) values ('profile_photo_rules', true, 'photo-rules-v2');
insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000b1c02/avatar.jpg');
update public.profiles set avatar_path = '00000000-0000-0000-0000-0000000b1c02/avatar.jpg', avatar_status = 'active' where id = '00000000-0000-0000-0000-0000000b1c02';
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c03","role":"authenticated"}', true);
set local role authenticated;
insert into public.consents (kind, granted, wording_version) values ('profile_photo_rules', true, 'photo-rules-v2');
insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000b1c03/avatar.jpg');
update public.profiles set avatar_path = '00000000-0000-0000-0000-0000000b1c03/avatar.jpg', avatar_status = 'active' where id = '00000000-0000-0000-0000-0000000b1c03';
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c04","role":"authenticated"}', true);
set local role authenticated;
insert into public.consents (kind, granted, wording_version) values ('profile_photo_rules', true, 'photo-rules-v2');
insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000b1c04/avatar.jpg');
update public.profiles set avatar_path = '00000000-0000-0000-0000-0000000b1c04/avatar.jpg', avatar_status = 'active' where id = '00000000-0000-0000-0000-0000000b1c04';
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c05","role":"authenticated"}', true);
set local role authenticated;
insert into public.consents (kind, granted, wording_version) values ('profile_photo_rules', true, 'photo-rules-v2');
insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000b1c05/avatar.jpg');
update public.profiles set avatar_path = '00000000-0000-0000-0000-0000000b1c05/avatar.jpg', avatar_status = 'active' where id = '00000000-0000-0000-0000-0000000b1c05';
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c06","role":"authenticated"}', true);
set local role authenticated;
insert into public.consents (kind, granted, wording_version) values ('profile_photo_rules', true, 'photo-rules-v2');
insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000b1c06/avatar.jpg');
update public.profiles set avatar_path = '00000000-0000-0000-0000-0000000b1c06/avatar.jpg', avatar_status = 'active' where id = '00000000-0000-0000-0000-0000000b1c06';
reset role;
select set_config('request.jwt.claims', '', true);

-- Public consent for all but O2; O3 switches the Lounge photo off; O4 was removed; V blocks O5.
insert into public.consents (member_id, kind, granted, wording_version)
select m, 'profile_photo_public', true, 'photo-rules-v2' from unnest(array['00000000-0000-0000-0000-0000000b1c01', '00000000-0000-0000-0000-0000000b1c03', '00000000-0000-0000-0000-0000000b1c04', '00000000-0000-0000-0000-0000000b1c05', '00000000-0000-0000-0000-0000000b1c06']::uuid[]) as m;
update public.profiles set show_photo_in_lounge = false where id = '00000000-0000-0000-0000-0000000b1c03';
update public.profiles set avatar_status = 'removed', avatar_path = null where id = '00000000-0000-0000-0000-0000000b1c04';
insert into public.blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-0000000b1c10', '00000000-0000-0000-0000-0000000b1c05');

-- ---- Columns and consent kind ----------------------------------------------------------------
select is((select show_photo_in_lounge from public.profiles where id = '00000000-0000-0000-0000-0000000b1c10'), true, 'the Lounge photo switch is on by default');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c01","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$update public.profiles set photo_step_seen_at = now() where id = '00000000-0000-0000-0000-0000000b1c01'$$, 'a member records that she passed the photo step');
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('profile_photo_public', true, 'photo-rules-v2')$$, 'consents accept profile_photo_public');
select throws_ok($$update public.profiles set avatar_status = 'hidden' where id = '00000000-0000-0000-0000-0000000b1c01'$$, '42501', null, 'a member cannot mark her own photo hidden');
select throws_ok($$update public.profiles set avatar_flagged_at = null where id = '00000000-0000-0000-0000-0000000b1c01'$$, '42501', null, 'a member cannot clear the flag');
reset role;
select set_config('request.jwt.claims', '', true);

-- ---- The visibility matrix, as V -------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c10","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c01/avatar.jpg'), 1, 'V sees a photo that meets every condition');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c02/avatar.jpg'), 0, 'no public consent: hidden from other members');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c03/avatar.jpg'), 0, 'Lounge photo switched off: hidden');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c04/avatar.jpg'), 0, 'removed by staff: hidden even while the file still exists');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c05/avatar.jpg'), 0, 'blocked: hidden');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name like '00000000-0000-0000-0000-0000000b1c%'), 2, 'listing the bucket shows V only the two photos she may see');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name like '00000000-0000-0000-0000-0000000b1c02/%'), 0, 'listing another member''s folder shows nothing');
select is(
  (select string_agg(right(member_id::text, 2) || ':' || coalesce(right(avatar_path, 13), '-'), ',' order by member_id)
   from public.lounge_authors(array['00000000-0000-0000-0000-0000000b1c01', '00000000-0000-0000-0000-0000000b1c02', '00000000-0000-0000-0000-0000000b1c03', '00000000-0000-0000-0000-0000000b1c04', '00000000-0000-0000-0000-0000000b1c05', '00000000-0000-0000-0000-0000000b1c40']::uuid[])),
  '01:01/avatar.jpg,02:-,03:-,04:-',
  'lounge_authors: a path only when visible; blocked and unseen authors are left out');
select is((select array_to_string(proargnames, ',') from pg_proc where proname = 'lounge_authors'), 'ids,member_id,nickname,avatar_path', 'lounge_authors returns only the nickname and the photo path');
select throws_ok($$select * from public.lounge_authors((select array_agg(gen_random_uuid()) from generate_series(1, 101)))$$, '22023', null, 'at most 100 authors per call');
select throws_ok($$insert into public.reports (target_type, target_id, reason) values ('profile_photo', '00000000-0000-0000-0000-0000000b1c02', 'other')$$, '42501', null, 'she cannot report a photo she cannot see');
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c11","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c01/avatar.jpg'), 0, 'no shared circle: hidden');
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c12","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c01/avatar.jpg'), 0, 'no Lounge access (Essential): hidden');
select throws_ok($$select * from public.lounge_authors(array['00000000-0000-0000-0000-0000000b1c01']::uuid[])$$, '42501', null, 'lounge_authors needs Lounge access');
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c03","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c03/avatar.jpg'), 1, 'the owner always sees her own photo');
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '', true);
set local role anon;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name like '00000000-0000-0000-0000-0000000b1c%'), 0, 'anonymous visitors see no photo');
reset role;
select set_config('request.jwt.claims', '', true);

-- ---- Three reports hide a photo ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c21","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$insert into public.reports (target_type, target_id, reason) values ('profile_photo', '00000000-0000-0000-0000-0000000b1c06', 'other')$$, 'R1 reports O6''s photo');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c06/avatar.jpg'), 0, 'after her report, R1 no longer sees the photo');
select throws_ok($$insert into public.reports (target_type, target_id, reason) values ('profile_photo', '00000000-0000-0000-0000-0000000b1c06', 'spam')$$, '42501', null, 'the same member cannot report the same photo twice (it is already hidden for her)');
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c22","role":"authenticated"}', true);
set local role authenticated;
insert into public.reports (target_type, target_id, reason) values ('profile_photo', '00000000-0000-0000-0000-0000000b1c06', 'other');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select avatar_status from public.profiles where id = '00000000-0000-0000-0000-0000000b1c06'), 'active', 'two reports do not hide it');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c23","role":"authenticated"}', true);
set local role authenticated;
insert into public.reports (target_type, target_id, reason) values ('profile_photo', '00000000-0000-0000-0000-0000000b1c06', 'sexual');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select avatar_status from public.profiles where id = '00000000-0000-0000-0000-0000000b1c06'), 'hidden', 'three members reporting hides it');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c10","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c06/avatar.jpg'), 0, 'a hidden photo is hidden from other members');
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c06","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c06/avatar.jpg'), 1, 'the owner still sees her hidden photo');
select throws_ok($$update public.profiles set avatar_status = 'active', avatar_path = '00000000-0000-0000-0000-0000000b1c06/avatar.jpg' where id = '00000000-0000-0000-0000-0000000b1c06'$$, 'PD008', null, 'she cannot switch a hidden photo back on without a new file');
reset role;
select set_config('request.jwt.claims', '', true);

-- ---- Staff: restore and remove -----------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c10","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.restore_avatar('00000000-0000-0000-0000-0000000b1c06')$$, '42501', null, 'a member cannot restore a photo');
select throws_ok($$select public.remove_avatar('00000000-0000-0000-0000-0000000b1c01', 'test')$$, '42501', null, 'a member cannot remove a photo');
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c30","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c06/avatar.jpg'), 1, 'staff see a hidden photo');
select lives_ok($$select public.restore_avatar('00000000-0000-0000-0000-0000000b1c06')$$, 'staff restore the hidden photo');
select throws_ok($$select public.restore_avatar('00000000-0000-0000-0000-0000000b1c01')$$, 'P0002', null, 'restore needs a hidden photo');
select lives_ok($$select public.remove_avatar('00000000-0000-0000-0000-0000000b1c01', 'Not a photo of the member')$$, 'staff remove O1''s photo');
reset role;
select set_config('request.jwt.claims', '', true);
select is((select avatar_status from public.profiles where id = '00000000-0000-0000-0000-0000000b1c06'), 'active', 'the restored photo is active');
select is((select count(*)::int from public.reports where target_type = 'profile_photo' and target_id = '00000000-0000-0000-0000-0000000b1c06' and status = 'dismissed'), 3, 'restoring dismisses the open reports');
select is((select count(*)::int from public.moderation_actions where action = 'restore_avatar' and target_id = '00000000-0000-0000-0000-0000000b1c06'), 1, 'the restore is logged');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c10","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c06/avatar.jpg'), 1, 'V sees the restored photo again');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000b1c01/avatar.jpg'), 0, 'V no longer sees the removed photo');
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c01","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$update public.profiles set avatar_status = 'active', avatar_path = '00000000-0000-0000-0000-0000000b1c01/avatar.jpg' where id = '00000000-0000-0000-0000-0000000b1c01'$$, 'PD008', null, 'after a removal the old file cannot come back');
reset role;
-- Stand-in for a later upload: in one test transaction now() never moves, so move the flag back.
select set_config('request.jwt.claims', '', true);
update public.profiles set avatar_flagged_at = now() - interval '1 minute' where id = '00000000-0000-0000-0000-0000000b1c01';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c01","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$update public.profiles set avatar_status = 'active', avatar_path = '00000000-0000-0000-0000-0000000b1c01/avatar.jpg' where id = '00000000-0000-0000-0000-0000000b1c01'$$, 'a file uploaded after the removal can become active');
reset role;
select set_config('request.jwt.claims', '', true);
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000b1c10","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-0000000b1c01'), 0, 'members still cannot read each other''s profiles');
reset role;
select set_config('request.jwt.claims', '', true);

select * from finish();
rollback;
