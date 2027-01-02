-- Task 1.13: the planner on real data.
-- * routine_steps.area and suggestion_id (glow score, category dot, Recommended)
-- * visits.reminder_offsets (her reminder choices) and reminder rows written by triggers
--   (members cannot write public.reminders; the 4.1 job sends them)
-- * rebooking intervals for hair and nails
-- * content tables the admin app edits later: insight_tips, catalogue_products
-- * her own rows: dismissed_items, member_products

-- ---- Columns ---------------------------------------------------------------------------------
alter table public.routine_steps
  add column area text not null default 'other' check (area in ('skin', 'hair', 'nails', 'other')),
  add column suggestion_id text check (char_length(suggestion_id) <= 80);

alter table public.visits
  add column reminder_offsets integer[] not null default '{1440,60}'
    check (
      cardinality(reminder_offsets) <= 4
      and 0 <= all (reminder_offsets)
      and 10080 >= all (reminder_offsets)
    );

comment on column public.visits.reminder_offsets is
  'Minutes before starts_at for each reminder she chose (default 1 day and 1 hour).';

-- ---- Rebooking intervals (Paula edits them in admin) -----------------------------------------
insert into public.rebooking_intervals (service_type, label, interval_days) values
  ('hair', 'Hair', 42),
  ('nails', 'Nails', 21)
on conflict (service_type) do nothing;

-- ---- Cadence and quiet hours (the app's isDueOn in packages/shared mirrors this) --------------
create or replace function private.step_due_on(cadence text, weekdays smallint[], start_date date, day date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select day >= start_date and (
    cadence = 'daily'
    or (cadence = 'every_other_day' and (day - start_date) % 2 = 0)
    or (cadence = 'weekdays' and extract(dow from day)::smallint = any (weekdays))
  );
$$;

-- The local time a reminder at `t` on `day` really goes out: moved to quiet_end when it falls in
-- her quiet hours. A window that crosses midnight (22:00 to 07:00) moves late evenings to the
-- next morning.
create or replace function private.outside_quiet_hours(day date, t time, enabled boolean, qs time, qe time)
returns timestamp
language sql
immutable
set search_path = ''
as $$
  select case
    when not enabled or qs = qe then day + t
    when qs < qe and t >= qs and t < qe then day + qe
    when qs > qe and t >= qs then (day + 1) + qe
    when qs > qe and t < qe then day + qe
    else day + t
  end;
$$;

revoke all on function private.step_due_on(text, smallint[], date, date) from public, anon;
revoke all on function private.outside_quiet_hours(date, time, boolean, time, time) from public, anon;
grant execute on function private.step_due_on(text, smallint[], date, date) to authenticated;
grant execute on function private.outside_quiet_hours(date, time, boolean, time, time) to authenticated;

-- ---- Visit reminders: one row per chosen offset, quiet hours ignored --------------------------
create or replace function private.sync_visit_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tz text;
  off integer;
  fire timestamptz;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.reminders r
    set status = 'cancelled'
    where r.target_type = 'visit' and r.target_id = old.id and r.status = 'pending';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if new.status <> 'scheduled' then
    return new;
  end if;
  select coalesce(p.timezone, 'Africa/Nairobi') into tz from public.profiles p where p.id = new.member_id;
  foreach off in array new.reminder_offsets loop
    fire := new.starts_at - make_interval(mins => off);
    continue when fire <= now();
    insert into public.reminders (member_id, target_type, target_id, offset_minutes, occurrence_date, fire_at)
    values (new.member_id, 'visit', new.id, off, (new.starts_at at time zone coalesce(tz, 'Africa/Nairobi'))::date, fire)
    on conflict (target_type, target_id, offset_minutes, occurrence_date) do update
      set fire_at = excluded.fire_at, status = 'pending', attempts = 0, sent_at = null, last_error = null
      -- A reminder already sent for the same moment is not sent again.
      where public.reminders.status <> 'sent' or public.reminders.fire_at <> excluded.fire_at;
  end loop;
  return new;
end;
$$;

revoke all on function private.sync_visit_reminders() from public, anon, authenticated;

create trigger visits_sync_reminders
  after insert or delete or update of starts_at, status, reminder_offsets on public.visits
  for each row execute function private.sync_visit_reminders();

-- ---- Step reminders: the next 7 days, moved out of her quiet hours ----------------------------
create or replace function private.sync_step_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  tz text;
  prefs public.notification_prefs;
  today date;
  day date;
  fire timestamptz;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.reminders r
    set status = 'cancelled'
    where r.target_type = 'routine_step' and r.target_id = old.id and r.status = 'pending';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if not new.active or new.reminder_time is null then
    return new;
  end if;
  select coalesce(p.timezone, 'Africa/Nairobi') into tz from public.profiles p where p.id = new.member_id;
  tz := coalesce(tz, 'Africa/Nairobi');
  select * into prefs from public.notification_prefs n where n.member_id = new.member_id;
  today := (now() at time zone tz)::date;
  for i in 0..6 loop
    day := today + i;
    continue when not private.step_due_on(new.cadence, new.weekdays, new.start_date, day);
    fire := private.outside_quiet_hours(
      day,
      new.reminder_time,
      coalesce(prefs.quiet_hours_enabled, true),
      coalesce(prefs.quiet_start, '22:00'),
      coalesce(prefs.quiet_end, '07:00')
    ) at time zone tz;
    continue when fire <= now();
    insert into public.reminders (member_id, target_type, target_id, offset_minutes, occurrence_date, fire_at)
    values (new.member_id, 'routine_step', new.id, 0, day, fire)
    on conflict (target_type, target_id, offset_minutes, occurrence_date) do update
      set fire_at = excluded.fire_at, status = 'pending', attempts = 0, sent_at = null, last_error = null
      where public.reminders.status <> 'sent' or public.reminders.fire_at <> excluded.fire_at;
  end loop;
  return new;
end;
$$;

revoke all on function private.sync_step_reminders() from public, anon, authenticated;

create trigger routine_steps_sync_reminders
  after insert or delete or update of reminder_time, cadence, weekdays, active, start_date
  on public.routine_steps
  for each row execute function private.sync_step_reminders();

-- ---- Content: insight tips and the product catalogue (staff write, members read) --------------
create table public.insight_tips (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  category text not null check (category in ('skin', 'hair', 'nails', 'routine', 'general')),
  title text not null check (char_length(title) between 1 and 80),
  body text not null check (char_length(body) between 1 and 400),
  min_plan text not null default 'essential' references public.plans (key),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.catalogue_products (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  name text not null check (char_length(name) between 1 and 80),
  category text not null check (category in ('skin', 'hair', 'nails', 'body')),
  skin_types text[] not null default '{}',
  hair_types text[] not null default '{}',
  goals text[] not null default '{}',
  image_path text check (char_length(image_path) <= 200),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.insight_tips enable row level security;
alter table public.catalogue_products enable row level security;
revoke all on table public.insight_tips, public.catalogue_products from anon, authenticated;
grant select, insert, update, delete on table public.insight_tips, public.catalogue_products to authenticated;

-- A tip shows to plans at or above its min_plan; staff see everything.
create policy "insight_tips: members read active for their plan"
  on public.insight_tips for select to authenticated
  using (
    (select private.is_admin())
    or (
      active
      and (select p.rank from public.plans p where p.key = min_plan)
        <= (select p.rank from public.plans p where p.key = private.active_plan((select auth.uid())))
    )
  );
create policy "insight_tips: staff insert" on public.insight_tips for insert to authenticated
  with check ((select private.is_admin()));
create policy "insight_tips: staff update" on public.insight_tips for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "insight_tips: staff delete" on public.insight_tips for delete to authenticated
  using ((select private.is_admin()));

create policy "catalogue_products: members read active"
  on public.catalogue_products for select to authenticated
  using (active or (select private.is_admin()));
create policy "catalogue_products: staff insert" on public.catalogue_products for insert to authenticated
  with check ((select private.is_admin()));
create policy "catalogue_products: staff update" on public.catalogue_products for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "catalogue_products: staff delete" on public.catalogue_products for delete to authenticated
  using ((select private.is_admin()));

create trigger insight_tips_set_updated_at
  before update on public.insight_tips
  for each row execute function public.set_updated_at();
create trigger catalogue_products_set_updated_at
  before update on public.catalogue_products
  for each row execute function public.set_updated_at();

-- ---- Her own rows: dismissed items and products saved from Recommended ------------------------
create table public.dismissed_items (
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  item_type text not null check (item_type in ('insight', 'product')),
  item_id text not null check (char_length(item_id) between 1 and 80),
  dismissed_at timestamptz not null default now(),
  primary key (member_id, item_type, item_id)
);

create table public.member_products (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  catalogue_product_id text references public.catalogue_products (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  category text not null check (category in ('skin', 'hair', 'nails', 'body')),
  added_at timestamptz not null default now(),
  unique (member_id, catalogue_product_id)
);

alter table public.dismissed_items enable row level security;
alter table public.member_products enable row level security;
revoke all on table public.dismissed_items, public.member_products from anon, authenticated;
grant select, insert, update, delete on table public.dismissed_items, public.member_products to authenticated;

create policy "dismissed_items: own rows"
  on public.dismissed_items for all to authenticated
  using (member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()));
create policy "member_products: own rows"
  on public.member_products for all to authenticated
  using (member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()));

-- ---- Placeholder content: Draft, Paula to replace ---------------------------------------------
insert into public.insight_tips (id, category, title, body, min_plan) values
  ('skin-spf-daily', 'skin', 'SPF every morning', 'Finish your morning with SPF, even on cloudy days. Draft, Paula to replace.', 'essential'),
  ('skin-double-cleanse', 'skin', 'Cleanse twice at night', 'A balm first, then a gentle cleanser, lifts the day off. Draft, Paula to replace.', 'essential'),
  ('skin-damp-moisturiser', 'skin', 'Moisturise on damp skin', 'Pat moisturiser on while your skin is still a little damp. Draft, Paula to replace.', 'essential'),
  ('skin-patch-test', 'skin', 'Patch test new products', 'Try a new product on a small patch for two days first. Draft, Paula to replace.', 'essential'),
  ('skin-pillowcase', 'skin', 'Fresh pillowcase', 'A clean pillowcase twice a week is kind to your skin. Draft, Paula to replace.', 'member'),
  ('hair-satin', 'hair', 'Sleep on satin', 'A satin bonnet or pillowcase keeps moisture in overnight. Draft, Paula to replace.', 'essential'),
  ('hair-loc', 'hair', 'Layer your moisture', 'Liquid, oil, then cream helps thirsty hair stay soft. Draft, Paula to replace.', 'essential'),
  ('hair-ends', 'hair', 'Care for your ends', 'Seal your ends with a little oil after wash day. Draft, Paula to replace.', 'essential'),
  ('hair-heat', 'hair', 'Protect before heat', 'Use a heat protectant every time you style with heat. Draft, Paula to replace.', 'essential'),
  ('hair-scalp', 'hair', 'A gentle scalp massage', 'Two minutes of scalp massage on wash day feels lovely. Draft, Paula to replace.', 'member'),
  ('nails-cuticle-oil', 'nails', 'Cuticle oil at night', 'A drop of cuticle oil before bed keeps nails flexible. Draft, Paula to replace.', 'essential'),
  ('nails-gloves', 'nails', 'Gloves for chores', 'Gloves for washing up protect nails and hands. Draft, Paula to replace.', 'essential'),
  ('nails-file', 'nails', 'File in one direction', 'Filing one way is gentler on the nail edge. Draft, Paula to replace.', 'essential'),
  ('nails-break', 'nails', 'A break between sets', 'A short break between gel sets lets nails recover. Draft, Paula to replace.', 'member'),
  ('routine-small-wins', 'routine', 'One step at a time', 'A short routine you keep beats a long one you skip. Draft, Paula to replace.', 'essential'),
  ('routine-same-time', 'routine', 'Same time each day', 'Doing your steps at the same time makes them easy to keep. Draft, Paula to replace.', 'essential'),
  ('routine-evening-reset', 'routine', 'An evening reset', 'Lay out tomorrow''s steps tonight. Draft, Paula to replace.', 'essential'),
  ('general-water', 'general', 'A glass of water', 'Keep water close while you do your routine. Draft, Paula to replace.', 'essential'),
  ('general-rest', 'general', 'Rest counts too', 'Good sleep shows on your skin and in your mood. Draft, Paula to replace.', 'essential'),
  ('general-me-time', 'general', 'Plan some me time', 'Put a little me time in your calendar this week. Draft, Paula to replace.', 'essential')
on conflict (id) do nothing;

insert into public.catalogue_products (id, name, category, skin_types, hair_types, goals, image_path, sort_order) values
  ('gentle-gel-cleanser', 'Gentle gel cleanser (Draft)', 'skin', '{oily,combination,normal,acne-prone}', '{}', '{regimen,consistency}', 'serum', 1),
  ('cream-cleanser', 'Cream cleanser (Draft)', 'skin', '{dry,sensitive,mature}', '{}', '{regimen,elegant}', 'cream', 2),
  ('hydrating-serum', 'Hydrating serum (Draft)', 'skin', '{dry,normal,combination,mature}', '{}', '{performance,elegant}', 'serum', 3),
  ('niacinamide-serum', 'Niacinamide serum (Draft)', 'skin', '{oily,combination,acne-prone}', '{}', '{performance}', 'serum', 4),
  ('mineral-spf', 'Mineral SPF 30 (Draft)', 'skin', '{}', '{}', '{consistency,regimen}', 'serum', 5),
  ('rich-night-cream', 'Rich night cream (Draft)', 'skin', '{dry,mature,sensitive}', '{}', '{elegant}', 'cream', 6),
  ('leave-in-conditioner', 'Leave-in conditioner (Draft)', 'hair', '{}', '{curly,coily}', '{regimen,consistency}', 'cream', 7),
  ('sealing-oil', 'Sealing oil (Draft)', 'hair', '{}', '{curly,coily,wavy}', '{performance}', 'serum', 8),
  ('lightweight-mist', 'Lightweight hair mist (Draft)', 'hair', '{}', '{straight,wavy}', '{consistency}', 'petals', 9),
  ('cuticle-oil', 'Cuticle oil (Draft)', 'nails', '{}', '{}', '{consistency,elegant}', 'serum', 10),
  ('nail-strengthener', 'Nail strengthener (Draft)', 'nails', '{}', '{}', '{performance}', 'petals', 11),
  ('body-butter', 'Shea body butter (Draft)', 'body', '{}', '{}', '{elegant}', 'cream', 12)
on conflict (id) do nothing;
