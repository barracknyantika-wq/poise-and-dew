-- Care (task 1.5): owner-only health appointments. Gates (flag, plan, consent), isolation from
-- other members and admins, consent withdrawal, reminders, account deletion, and visit venues.
begin;
create extension if not exists pgtap with schema extensions;

select plan(45);

-- A and B on Pro, M on Member, E on Essential; an owner admin and a staff admin (moderators).
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'care.a@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'care.b@example.test'),
  ('00000000-0000-0000-0000-00000000000e', 'care.e@example.test'),
  ('00000000-0000-0000-0000-0000000000cc', 'care.m@example.test'),
  ('00000000-0000-0000-0000-0000000000ad', 'care.owner@example.test'),
  ('00000000-0000-0000-0000-0000000000ae', 'care.staff@example.test');
insert into public.admin_users (user_id, role) values
  ('00000000-0000-0000-0000-0000000000ad', 'owner'),
  ('00000000-0000-0000-0000-0000000000ae', 'staff');
insert into public.subscriptions (member_id, plan_key, status, channel, current_period_end) values
  ('00000000-0000-0000-0000-00000000000a', 'pro', 'active', 'mpesa', now() + interval '30 days'),
  ('00000000-0000-0000-0000-00000000000b', 'pro', 'active', 'card', now() + interval '30 days'),
  ('00000000-0000-0000-0000-0000000000cc', 'member', 'active', 'mpesa', now() + interval '30 days');

select is((select enabled from public.feature_flags where key = 'care'), false, 'the care flag is seeded off');
select is((select string_agg(key, ',' order by rank) from public.plans where care_access), 'pro', 'only Pro includes Care');

-- ---- Flag off -------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('care', true, 'v1')$$, 'A gives Care consent');
select is(private.can_add_care(), false, 'with the flag off, can_add_care is false even for Pro with consent');
select throws_ok($$insert into public.care_appointments (condition, facility_name, starts_at) values ('eczema', 'Skin Clinic', '2027-01-20T07:00:00Z')$$, 'PD007', null, 'flag off blocks insert');
reset role;

update public.feature_flags set enabled = true where key = 'care';

-- ---- Plan and consent gates ----------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e"}', true);
set local role authenticated;
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('care', true, 'v1')$$, 'E (Essential) gives Care consent');
select throws_ok($$insert into public.care_appointments (condition, facility_name, starts_at) values ('acne', 'Clinic', now())$$, 'PD007', null, 'Essential cannot insert');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000cc"}', true);
set local role authenticated;
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('care', true, 'v1')$$, 'M (Member) gives Care consent');
select throws_ok($$insert into public.care_appointments (condition, facility_name, starts_at) values ('acne', 'Clinic', now())$$, 'PD007', null, 'Member cannot insert');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
set local role authenticated;
select is(private.can_add_care(), false, 'B (Pro, no consent): can_add_care is false');
select throws_ok($$insert into public.care_appointments (condition, facility_name, starts_at) values ('keloids', 'Clinic', now())$$, 'PD007', null, 'Pro without consent cannot insert');
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('care', true, 'v1')$$, 'B gives Care consent');
select lives_ok($$insert into public.care_appointments (id, condition, facility_name, starts_at) values ('c0000000-0000-0000-0000-0000000000b1', 'psoriasis', 'Derm Centre', '2027-01-22T06:00:00Z')$$, 'B (Pro with consent) adds an appointment');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select is(private.can_add_care(), true, 'A (Pro, consent, flag on): can_add_care is true');
select lives_ok($$insert into public.care_appointments (id, condition, facility_name, facility_area, doctor_name, starts_at, notes, prescription_notes) values ('c0000000-0000-0000-0000-0000000000a1', 'eczema', 'Skin Clinic', 'Westlands', 'Dr. Njeri', '2027-01-20T07:00:00Z', 'Flare on both hands', 'Emollient twice daily')$$, 'A adds an appointment with every field');
select is((select starts_at from public.care_appointments where id = 'c0000000-0000-0000-0000-0000000000a1'), '2027-01-20T10:00:00+03:00'::timestamptz, 'starts_at keeps the UTC instant');
select throws_ok($$insert into public.care_appointments (member_id, condition, facility_name, starts_at) values ('00000000-0000-0000-0000-00000000000b', 'acne', 'Clinic', now())$$, '42501', null, 'A cannot add a row for B');
select throws_ok($$insert into public.care_appointments (condition, facility_name, starts_at) values ('rosacea', 'Clinic', now())$$, '23514', null, 'only the listed conditions are accepted');
reset role;

-- ---- Isolation: another member ---------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
set local role authenticated;
select is((select count(*)::int from public.care_appointments where member_id = '00000000-0000-0000-0000-00000000000a'), 0, 'B cannot read A''s appointments');
select lives_ok($$update public.care_appointments set notes = 'changed by B' where id = 'c0000000-0000-0000-0000-0000000000a1'$$, 'B''s update of A''s row is filtered by RLS');
select lives_ok($$delete from public.care_appointments where id = 'c0000000-0000-0000-0000-0000000000a1'$$, 'B''s delete of A''s row is filtered by RLS');
select is((select count(*)::int from public.consents where kind = 'care' and member_id <> '00000000-0000-0000-0000-00000000000b'), 0, 'B cannot read anyone else''s Care consent');
reset role;
select is((select notes from public.care_appointments where id = 'c0000000-0000-0000-0000-0000000000a1'), 'Flare on both hands', 'A''s row is untouched and still there');

-- ---- Isolation: admins (owner and staff moderators) and anonymous ---------------------------
insert into public.consents (member_id, kind, granted, wording_version) values
  ('00000000-0000-0000-0000-00000000000e', 'analytics', true, 'v1');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad"}', true);
set local role authenticated;
select is((select count(*)::int from public.care_appointments), 0, 'the owner admin reads no Care appointments');
select is((select count(*)::int from public.consents where kind = 'care'), 0, 'the owner admin cannot see who gave Care consent');
select is((select count(*)::int from public.consents where kind = 'analytics'), 1, 'admins still read other consent kinds');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ae"}', true);
set local role authenticated;
select is((select count(*)::int from public.care_appointments), 0, 'a staff admin (moderator) reads no Care appointments');
select lives_ok($$delete from public.care_appointments$$, 'a staff admin''s delete is filtered by RLS');
reset role;
select is((select count(*)::int from public.care_appointments), 2, 'both appointments survive the admin''s delete');

select ok(not has_table_privilege('anon', 'public.care_appointments', 'SELECT') and not has_table_privilege('anon', 'public.care_appointments', 'INSERT'), 'anonymous visitors have no access to Care');

-- ---- Reminders --------------------------------------------------------------------------------
insert into public.reminders (member_id, target_type, target_id, offset_minutes, occurrence_date, fire_at) values
  ('00000000-0000-0000-0000-00000000000a', 'care_appointment', 'c0000000-0000-0000-0000-0000000000a1', 1440, '2027-01-19', '2027-01-19T07:00:00Z'),
  ('00000000-0000-0000-0000-00000000000b', 'care_appointment', 'c0000000-0000-0000-0000-0000000000b1', 60, '2027-01-22', '2027-01-22T05:00:00Z');
select is(public.reminder_respects_quiet_hours('care_appointment'), false, 'Care reminders ignore quiet hours');
select is(public.reminder_respects_quiet_hours('visit'), false, 'visit reminders ignore quiet hours too');
select is(public.reminder_respects_quiet_hours('routine_step'), true, 'routine reminders respect quiet hours');

-- ---- Consent withdrawal ------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('health_answers', true, 'v1'); insert into public.health_answers (conditions) values ('{eczema}'); insert into public.consents (kind, granted, wording_version) values ('care', false, 'v1')$$, 'A saves health answers, then withdraws Care consent');
select throws_ok($$insert into public.care_appointments (condition, facility_name, starts_at) values ('acne', 'Clinic', now())$$, 'PD007', null, 'after withdrawal, new appointments are refused');
select throws_ok($$update public.care_appointments set notes = 'edit' where id = 'c0000000-0000-0000-0000-0000000000a1'$$, '42501', null, 'after withdrawal, edits are refused');
select is((select count(*)::int from public.care_appointments), 1, 'after withdrawal, her existing appointment is still readable');
select is((select count(*)::int from public.health_answers), 1, 'withdrawing Care consent leaves her health answers alone');
select lives_ok($$delete from public.care_appointments where id = 'c0000000-0000-0000-0000-0000000000a1'$$, 'she can still delete her appointment');
reset role;
select is((select count(*)::int from public.reminders where target_id = 'c0000000-0000-0000-0000-0000000000a1'), 0, 'deleting an appointment deletes its reminders');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b"}', true);
set local role authenticated;
select lives_ok($$insert into public.consents (kind, granted, wording_version) values ('health_answers', false, 'v1')$$, 'B withdraws health consent');
select is((select count(*)::int from public.care_appointments), 1, 'withdrawing health consent leaves her Care appointments alone');
reset role;

-- ---- Account deletion ---------------------------------------------------------------------------
delete from auth.users where id = '00000000-0000-0000-0000-00000000000b';
select is((select count(*)::int from public.care_appointments where member_id = '00000000-0000-0000-0000-00000000000b') + (select count(*)::int from public.reminders where member_id = '00000000-0000-0000-0000-00000000000b'), 0, 'deleting her account removes her Care appointments and their reminders');

-- ---- Visit venue ---------------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a"}', true);
set local role authenticated;
select lives_ok($$insert into public.visits (service, venue_name, venue_area, starts_at) values ('Braids', 'Maison Texture', 'Kilimani', now()); insert into public.visits (service, starts_at) values ('No venue', now())$$, 'a visit takes an optional venue name and area');
reset role;
select is((select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'visits' and column_name = 'place'), 0, 'visits.place is gone (renamed to venue_name)');

select * from finish();
rollback;
