-- Profile pictures (task 1.11; Lounge visibility is in lounge_photos.test.sql): the avatars bucket, its storage policies, the avatar
-- columns on profiles with their guard trigger and daily limit, and remove_avatar for staff.
-- Everything runs in one transaction and rolls back, so the seed baseline is unchanged.
begin;
create extension if not exists pgtap with schema extensions;

select plan(29);

-- Members A and B, and staff S (a staff row in admin_users). Unique ids for this file.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a7a01', 'avatars.a@example.test', '{"display_name": "Amara"}'),
  ('00000000-0000-0000-0000-0000000a7a02', 'avatars.b@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000a7a05', 'avatars.staff@example.test', '{}');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000a7a05', 'staff');

-- ---- The bucket ----------------------------------------------------------------------------------
select is((select public from storage.buckets where id = 'avatars'), false, 'the avatars bucket is private');
select is((select file_size_limit from storage.buckets where id = 'avatars'), 2097152::bigint, 'avatars are at most 2 MB');
select is((select allowed_mime_types from storage.buckets where id = 'avatars'), array['image/jpeg'], 'avatars accept only JPEG');

-- ---- Member A ------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000a7a01","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000a7a01/avatar.jpg')$$,
  '42501', null, 'no upload before she accepts the picture rules');
select lives_ok(
  $$insert into public.consents (kind, granted, wording_version) values ('profile_photo_rules', true, 'photo-rules-v1')$$,
  'A accepts the picture rules');
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000a7a01/avatar.jpg')$$,
  'A uploads her own {uid}/avatar.jpg');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000a7a01/other.jpg')$$,
  '42501', null, 'any other file name in her folder is refused');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-0000000a7a02/avatar.jpg')$$,
  '42501', null, 'she cannot upload into another member''s folder');

select lives_ok(
  $$update public.profiles set avatar_path = '00000000-0000-0000-0000-0000000a7a01/avatar.jpg', avatar_status = 'active' where id = '00000000-0000-0000-0000-0000000a7a01'$$,
  'A sets her photo on her profile');
select isnt((select avatar_updated_at from public.profiles where id = '00000000-0000-0000-0000-0000000a7a01'), null, 'the database stamps avatar_updated_at');
select is((select count(*)::int from public.avatar_changes), 1, 'the change is logged and she can read her own log');

select throws_ok(
  $$update public.profiles set avatar_status = 'removed' where id = '00000000-0000-0000-0000-0000000a7a01'$$,
  '42501', null, 'a member cannot mark her photo removed');
select throws_ok(
  $$update public.profiles set avatar_path = '00000000-0000-0000-0000-0000000a7a01/elsewhere.jpg' where id = '00000000-0000-0000-0000-0000000a7a01'$$,
  '22023', null, 'the path must be exactly her {uid}/avatar.jpg');
select throws_ok(
  $$update public.profiles set avatar_removed_reason = 'none' where id = '00000000-0000-0000-0000-0000000a7a01'$$,
  '42501', null, 'a member cannot write the removal reason');
select throws_ok(
  $$select public.remove_avatar('00000000-0000-0000-0000-0000000a7a02', 'test')$$,
  '42501', null, 'a member cannot call remove_avatar');

-- Four more changes make five in 24 hours; the sixth is refused, in the table and in storage.
select lives_ok(
  $q$do $d$ begin for i in 1..4 loop
    update public.profiles set avatar_status = 'active', avatar_path = '00000000-0000-0000-0000-0000000a7a01/avatar.jpg'
    where id = '00000000-0000-0000-0000-0000000a7a01';
  end loop; end $d$$q$,
  'A changes her photo four more times (five today)');
select throws_ok(
  $$update public.profiles set avatar_status = 'active', avatar_path = '00000000-0000-0000-0000-0000000a7a01/avatar.jpg' where id = '00000000-0000-0000-0000-0000000a7a01'$$,
  'PD007', null, 'the sixth change in 24 hours is refused');
select throws_ok(
  $$update storage.objects set metadata = '{"v":2}' where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000a7a01/avatar.jpg'$$,
  '42501', null, 'storage refuses a sixth upload too');
reset role;

-- ---- Member B and anon see nothing ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000a7a02","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 0, 'B (no Lounge access, no public consent) cannot see A''s photo');
select is((select count(*)::int from public.avatar_changes), 0, 'B cannot read A''s photo changes');
select is((select avatar_path from public.profiles where id = '00000000-0000-0000-0000-0000000a7a01'), null, 'B cannot read A''s profile or photo path');
reset role;

select set_config('request.jwt.claims', '', true);
set local role anon;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars'), 0, 'anonymous visitors cannot see any avatar');
reset role;

-- ---- Staff ---------------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000a7a05","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = '00000000-0000-0000-0000-0000000a7a01/avatar.jpg'), 1, 'staff can see A''s photo for moderation');
select throws_ok(
  $$select public.remove_avatar('00000000-0000-0000-0000-0000000a7a01', '   ')$$,
  '22023', null, 'a removal needs a reason');
select is(
  public.remove_avatar('00000000-0000-0000-0000-0000000a7a01', 'Not a photo of you'),
  '00000000-0000-0000-0000-0000000a7a01/avatar.jpg',
  'staff remove A''s photo; the old path comes back for the Edge Function to delete');
select is((select avatar_status from public.profiles where id = '00000000-0000-0000-0000-0000000a7a01'), 'removed', 'her photo is marked removed');
select is(
  (select count(*)::int from public.moderation_actions where action = 'remove_avatar' and target_type = 'avatar' and target_id = '00000000-0000-0000-0000-0000000a7a01'),
  1, 'the removal is written to the moderation log');
reset role;

-- ---- A sees why, and can start again ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000a7a01","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select avatar_removed_reason || '|' || coalesce(avatar_path, 'no path') from public.profiles where id = '00000000-0000-0000-0000-0000000a7a01'),
  'Not a photo of you|no path', 'A sees the reason and the path is cleared');
select lives_ok(
  $$update public.profiles set avatar_status = 'none' where id = '00000000-0000-0000-0000-0000000a7a01'$$,
  'A can clear the removed state');
reset role;

select * from finish();
rollback;
