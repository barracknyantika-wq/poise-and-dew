-- Task 1.13: reminder rows from visits and steps, content tables, dismissed items, saved products.
-- Ids use the 000000c13… prefix; everything is rolled back, so the seed baseline is unchanged.
begin;
create extension if not exists pgtap with schema extensions;

select plan(37);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000c13a00', 'c13.a@example.test'),
  ('00000000-0000-0000-0000-000000c13b00', 'c13.b@example.test'),
  ('00000000-0000-0000-0000-000000c13f00', 'c13.staff@example.test');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-000000c13f00', 'staff');

-- Content rows owned by this test (the seeded Draft rows stay untouched).
insert into public.insight_tips (id, category, title, body, min_plan, active) values
  ('c13-essential', 'skin', 'Essential tip', 'Body', 'essential', true),
  ('c13-member', 'hair', 'Member tip', 'Body', 'member', true),
  ('c13-off', 'nails', 'Inactive tip', 'Body', 'essential', false);
insert into public.catalogue_products (id, name, category, active) values
  ('c13-on', 'Active product', 'skin', true),
  ('c13-off', 'Inactive product', 'skin', false);

select is((select count(*)::int from public.insight_tips where id not like 'c13-%'), 20, 'the migration seeds 20 Draft tips');
select is((select count(*)::int from public.catalogue_products where id not like 'c13-%'), 12, 'the migration seeds 12 Draft products');
select is((select interval_days from public.rebooking_intervals where service_type = 'hair'), 42, 'hair is rebooked every 6 weeks');
select is((select interval_days from public.rebooking_intervals where service_type = 'nails'), 21, 'nails every 3 weeks');

-- ---- A on Essential: content she may read -----------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000c13a00"}', true);
set local role authenticated;
select is(
  (select string_agg(id, ',' order by id) from public.insight_tips where id like 'c13-%'),
  'c13-essential',
  'Essential reads active tips for her plan only'
);
select is(
  (select string_agg(id, ',' order by id) from public.catalogue_products where id like 'c13-%'),
  'c13-on',
  'members read active products only'
);
select throws_ok($$insert into public.insight_tips (id, category, title, body) values ('c13-new', 'skin', 'T', 'B')$$, '42501', null, 'a member cannot add a tip');
select throws_ok($$insert into public.catalogue_products (id, name, category) values ('c13-new', 'P', 'skin')$$, '42501', null, 'a member cannot add a product');
select lives_ok($$update public.insight_tips set title = 'Changed'; delete from public.catalogue_products$$, 'her update and delete on content match nothing');
reset role;
select is((select title from public.insight_tips where id = 'c13-essential'), 'Essential tip', 'the tip is unchanged');
select is((select count(*)::int from public.catalogue_products where id like 'c13-%'), 2, 'the products are still there');

-- ---- A upgrades to Member: the member tip appears ---------------------------------------------
select set_config('request.jwt.claims', '', true);
insert into public.subscriptions (member_id, plan_key, status, current_period_end)
values ('00000000-0000-0000-0000-000000c13a00', 'member', 'active', now() + interval '30 days');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000c13a00"}', true);
set local role authenticated;
select is(
  (select string_agg(id, ',' order by id) from public.insight_tips where id like 'c13-%'),
  'c13-essential,c13-member',
  'Member also reads member tips'
);

-- ---- Her own rows -----------------------------------------------------------------------------
select lives_ok($$insert into public.dismissed_items (item_type, item_id) values ('product', 'c13-on'), ('insight', 'tip:c13-essential')$$, 'A dismisses a product and a tip');
select throws_ok($$insert into public.dismissed_items (item_type, item_id) values ('product', 'c13-on')$$, '23505', null, 'dismissing twice is one row');
select lives_ok($$insert into public.member_products (id, catalogue_product_id, name, category) values ('00000000-0000-0000-0000-000000c13a01', 'c13-on', 'Active product', 'skin')$$, 'A saves a product');

-- ---- Visit reminders --------------------------------------------------------------------------
select lives_ok($$insert into public.visits (id, service, starts_at) values ('00000000-0000-0000-0000-000000c13a10', 'Silk press', '2027-06-10T10:00:00+03:00')$$, 'A adds a visit with the default reminders');
select is(
  (select string_agg(offset_minutes || '@' || to_char(fire_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI'), ',' order by offset_minutes)
   from public.reminders where target_id = '00000000-0000-0000-0000-000000c13a10' and status = 'pending'),
  '60@2027-06-10 06:00,1440@2027-06-09 07:00',
  'two reminder rows: 1 day and 1 hour before'
);
select lives_ok($$insert into public.visits (id, service, starts_at, reminder_offsets) values ('00000000-0000-0000-0000-000000c13a11', 'Early nails', '2027-06-12T02:00:00+03:00', '{60}')$$, 'a visit at 2 am with only the 1 hour reminder');
select is(
  (select to_char(fire_at at time zone 'Africa/Nairobi', 'HH24:MI') from public.reminders where target_id = '00000000-0000-0000-0000-000000c13a11'),
  '01:00',
  'visit reminders ignore quiet hours'
);
select lives_ok($$update public.visits set starts_at = '2027-06-15T10:00:00+03:00' where id = '00000000-0000-0000-0000-000000c13a10'$$, 'A moves the visit');
select is(
  (select count(*)::int from public.reminders where target_id = '00000000-0000-0000-0000-000000c13a10' and status = 'pending' and occurrence_date = '2027-06-15'),
  2,
  'moving a visit writes its reminders for the new day'
);
select is(
  (select count(*)::int from public.reminders where target_id = '00000000-0000-0000-0000-000000c13a10' and status = 'cancelled' and occurrence_date = '2027-06-10'),
  2,
  'and cancels the old ones'
);
select lives_ok($$update public.visits set status = 'cancelled' where id = '00000000-0000-0000-0000-000000c13a10'$$, 'A cancels the visit');
select is((select count(*)::int from public.reminders where target_id = '00000000-0000-0000-0000-000000c13a10' and status = 'pending'), 0, 'a cancelled visit has no pending reminders');
select lives_ok($$delete from public.visits where id = '00000000-0000-0000-0000-000000c13a11'$$, 'A deletes a visit');
select is((select count(*)::int from public.reminders where target_id = '00000000-0000-0000-0000-000000c13a11' and status = 'pending'), 0, 'a deleted visit has no pending reminders');

-- ---- Step reminders: next 7 days, out of quiet hours (22:00 to 07:00 by default) --------------
insert into public.routines (id, part, name) values ('00000000-0000-0000-0000-000000c13a20', 'evening', 'Evening');
select throws_ok($$insert into public.routine_steps (routine_id, name, area) values ('00000000-0000-0000-0000-000000c13a20', 'X', 'face')$$, '23514', null, 'a step area must be skin, hair, nails or other');
select lives_ok($$insert into public.routine_steps (id, routine_id, name, reminder_time) values ('00000000-0000-0000-0000-000000c13a21', '00000000-0000-0000-0000-000000c13a20', 'Night serum', '23:00')$$, 'A adds a daily step at 11 pm');
select is(
  (select count(*)::int from public.reminders where target_id = '00000000-0000-0000-0000-000000c13a21' and status = 'pending'),
  7,
  'a daily step gets 7 days of reminders'
);
select ok(
  (select bool_and(to_char(fire_at at time zone 'Africa/Nairobi', 'HH24:MI') = '07:00')
   from public.reminders where target_id = '00000000-0000-0000-0000-000000c13a21'),
  'an 11 pm step reminder moves to 7 am, the end of her quiet hours'
);
select lives_ok($$insert into public.routine_steps (id, routine_id, name, reminder_time, cadence, weekdays) values ('00000000-0000-0000-0000-000000c13a22', '00000000-0000-0000-0000-000000c13a20', 'Hair mask', '23:30', 'weekdays', '{1}')$$, 'A adds a Monday step');
select is(
  (select count(*)::int from public.reminders where target_id = '00000000-0000-0000-0000-000000c13a22' and status = 'pending'),
  1,
  'a Monday step gets one reminder in the next 7 days'
);
select lives_ok($$update public.routine_steps set active = false where id = '00000000-0000-0000-0000-000000c13a21'$$, 'A pauses the daily step');
select is((select count(*)::int from public.reminders where target_id = '00000000-0000-0000-0000-000000c13a21' and status = 'pending'), 0, 'a paused step has no pending reminders');
reset role;

-- ---- B sees none of A's rows ------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000c13b00"}', true);
set local role authenticated;
select is(
  (select count(*)::int from public.dismissed_items) + (select count(*)::int from public.member_products),
  0,
  'B cannot read A''s dismissed items or saved products'
);
select throws_ok($$insert into public.member_products (member_id, name, category) values ('00000000-0000-0000-0000-000000c13a00', 'Sneaky', 'skin')$$, '42501', null, 'B cannot save a product for A');
reset role;

-- ---- Staff write content ----------------------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000c13f00"}', true);
set local role authenticated;
select lives_ok($$insert into public.insight_tips (id, category, title, body) values ('c13-staff', 'general', 'Staff tip', 'Body'); update public.catalogue_products set active = true where id = 'c13-off'$$, 'staff add a tip and switch a product on');
reset role;

select * from finish();
rollback;
