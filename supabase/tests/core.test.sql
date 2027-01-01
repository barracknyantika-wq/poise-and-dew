-- Core: profiles, survey and health answers, consents, devices, notification prefs, feature flags.
begin;
create extension if not exists pgtap with schema extensions;

select plan(36);

-- Members: A (Amara), B, and an admin.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'core.a@example.test', '{"display_name": "Amara"}'),
  ('00000000-0000-0000-0000-00000000000b', 'core.b@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000000ad', 'core.admin@example.test', '{}');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000000ad', 'owner');

select is((select count(*)::int from public.profiles where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000ad')), 3, 'sign up creates one profile per user (trigger)');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'Amara', 'display name comes from sign up metadata');
select is((select count(*)::int from public.notification_prefs where member_id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000ad')), 3, 'notification prefs are created with the profile');

-- Anonymous visitors get nothing but the feature flags.
set local role anon;
select throws_ok('select * from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select * from public.survey_answers', '42501', null, 'anon cannot read survey answers');
select throws_ok('select * from public.health_answers', '42501', null, 'anon cannot read health answers');
select throws_ok('select * from public.consents', '42501', null, 'anon cannot read consents');
select throws_ok('select * from public.devices', '42501', null, 'anon cannot read devices');
select is((select count(*)::int from public.feature_flags where not enabled), 3, 'anon reads the feature flags, all three seeded off');
reset role;

-- Member A fills in her answers.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select lives_ok($$insert into public.survey_answers (skin_type, goals) values ('combination', '{glow}')$$, 'A saves her survey answers');
select throws_ok($$insert into public.health_answers (conditions) values ('{eczema}')$$, '42501', null, 'health answers are refused without consent');
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('health_answers', true, 'v1')$$, 'A gives health consent');
select lives_ok($$insert into public.health_answers (conditions) values ('{eczema}')$$, 'health answers are saved with consent');
select lives_ok($$insert into public.devices (fcm_token) values ('token-a')$$, 'A registers a device');
select is((select count(*)::int from public.profiles), 1, 'A sees only her own profile');
select throws_ok($$update public.profiles set circles_suspended_until = now()$$, '42501', null, 'A cannot change her suspension');
select lives_ok($$update public.profiles set welcomed_at = now()$$, 'A records that she has seen Welcome');
select lives_ok($$update public.feature_flags set enabled = true$$, 'A''s attempt to switch a feature on is silently filtered by RLS');
reset role;

-- Member B cannot read or change A.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
set local role authenticated;
select is((select count(*)::int from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 0, 'B cannot read A''s profile');
select is((select count(*)::int from public.survey_answers), 0, 'B cannot read A''s survey answers');
select is((select count(*)::int from public.health_answers), 0, 'B cannot read A''s health answers');
select is((select count(*)::int from public.consents), 0, 'B cannot read A''s consents');
select is((select count(*)::int from public.devices), 0, 'B cannot read A''s devices');
select lives_ok($$update public.profiles set display_name = 'Hacked' where id = '00000000-0000-0000-0000-00000000000a'$$, 'B''s update of A''s profile matches no rows');
select lives_ok($$update public.profiles set welcomed_at = null where id = '00000000-0000-0000-0000-00000000000a'$$, 'B''s update of A''s welcomed_at matches no rows');
select throws_ok($$insert into public.survey_answers (member_id, skin_type) values ('00000000-0000-0000-0000-00000000000a', 'oily')$$, '42501', null, 'B cannot write answers for A');
reset role;

-- The admin reads survey answers but never health answers.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad"}', true);
set local role authenticated;
select is((select count(*)::int from public.survey_answers where member_id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')), 1, 'admin reads survey answers');
select is((select count(*)::int from public.health_answers), 0, 'admin cannot read health answers');
reset role;

-- Withdrawing consent deletes the health answers.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('health_answers', false, 'v1')$$, 'A withdraws health consent');
select throws_ok($$delete from public.consents$$, '42501', null, 'consents cannot be deleted');
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('push_reminders', true, 'push-v1')$$, 'A saves her push reminders choice');
select throws_ok($$insert into public.consents (kind, granted, wording_version) values ('marketing', true, 'v1')$$, '23514', null, 'an unknown consent kind is refused');
reset role;
select is((select count(*)::int from public.health_answers), 0, 'withdrawal deleted her health answers');
select is((select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), 'Amara', 'A''s profile is unchanged by B');
select isnt((select welcomed_at from public.profiles where id = '00000000-0000-0000-0000-00000000000a'), null, 'A''s welcomed_at is set and B could not clear it');
select is((select count(*)::int from public.feature_flags where enabled), 0, 'no feature was switched on by a member');

select * from finish();
rollback;
