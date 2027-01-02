-- Photo upload and consent (task 1.14): the storage policy checks profile_photo_rules, the same
-- consent the app saves first and on its own. Saving profile_photo_public alone is not enough,
-- and the newest rules row decides. Everything rolls back.
begin;
create extension if not exists pgtap with schema extensions;

select plan(10);

-- C1 agrees as the app does, C2 never agrees, C3 has only the public consent, C4 withdraws.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-000000c14001', 'photo.c1@example.test', '{}'),
  ('00000000-0000-0000-0000-000000c14002', 'photo.c2@example.test', '{}'),
  ('00000000-0000-0000-0000-000000c14003', 'photo.c3@example.test', '{}'),
  ('00000000-0000-0000-0000-000000c14004', 'photo.c4@example.test', '{}');

-- ---- C1: the rules consent, then the public consent, as two inserts -----------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000c14001","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$insert into public.consents (kind, granted, wording_version) values ('profile_photo_rules', true, 'photo-rules-v2')$$,
  'C1 saves the picture rules consent on its own');
select lives_ok(
  $$insert into public.consents (kind, granted, wording_version) values ('profile_photo_public', true, 'photo-rules-v2')$$,
  'C1 then saves the Lounge consent');
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-000000c14001/avatar.jpg')$$,
  'with consent, C1 uploads her {uid}/avatar.jpg');
select lives_ok(
  $$update public.profiles set avatar_path = '00000000-0000-0000-0000-000000c14001/avatar.jpg', avatar_status = 'active' where id = '00000000-0000-0000-0000-000000c14001'$$,
  'and points her profile at it');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-000000c14002/avatar.jpg')$$,
  '42501', null, 'even with consent she cannot write another member''s path');
reset role;

-- ---- C2: no consent -----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000c14002","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-000000c14002/avatar.jpg')$$,
  '42501', null, 'without consent the upload is refused');
reset role;

-- ---- C3: only the public consent ----------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000c14003","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$insert into public.consents (kind, granted, wording_version) values ('profile_photo_public', true, 'photo-rules-v2')$$,
  'C3 saves only the Lounge consent');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-000000c14003/avatar.jpg')$$,
  '42501', null, 'the Lounge consent alone does not allow an upload');
reset role;

-- ---- C4: agrees, then withdraws; the newest row decides ------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000c14004","role":"authenticated"}', true);
reset role;
-- An hour earlier, so the withdrawal below is clearly the newest row (one transaction, one now()).
insert into public.consents (member_id, kind, granted, wording_version, created_at)
values ('00000000-0000-0000-0000-000000c14004', 'profile_photo_rules', true, 'photo-rules-v2', now() - interval '1 hour');
set local role authenticated;
select lives_ok(
  $$insert into public.consents (kind, granted, wording_version) values ('profile_photo_rules', false, 'photo-rules-v2')$$,
  'C4 withdraws the picture rules consent');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-000000c14004/avatar.jpg')$$,
  '42501', null, 'after withdrawing, the upload is refused');
reset role;

select * from finish();
rollback;
