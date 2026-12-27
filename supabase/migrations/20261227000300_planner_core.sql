-- Planner: visits, routines, routine steps and daily logs, with the free plan limits
-- (read from public.plans through active_plan) enforced by triggers.
-- Error codes: PD001 = routine step limit reached, PD002 = monthly visit limit reached.

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  service text not null check (char_length(service) between 1 and 120),
  place text check (char_length(place) <= 140),
  starts_at timestamptz not null,
  notes text check (char_length(notes) <= 400),
  price_kes integer check (price_kes >= 0),
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index visits_member_starts_idx on public.visits (member_id, starts_at);

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  part text not null check (part in ('morning', 'evening', 'weekly')),
  name text not null check (char_length(name) between 1 and 80),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index routines_member_idx on public.routines (member_id);

create table public.routine_steps (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  routine_id uuid not null references public.routines (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  detail text check (char_length(detail) <= 160),
  -- Local time in her timezone; null means no reminder.
  reminder_time time,
  cadence text not null default 'daily' check (cadence in ('daily', 'every_other_day', 'weekdays')),
  -- 0 = Sunday ... 6 = Saturday, used when cadence = 'weekdays'.
  weekdays smallint[] not null default '{}' check (weekdays <@ '{0,1,2,3,4,5,6}'::smallint[]),
  start_date date not null default current_date,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index routine_steps_member_idx on public.routine_steps (member_id, active);
create index routine_steps_routine_idx on public.routine_steps (routine_id);

create table public.routine_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  step_id uuid not null references public.routine_steps (id) on delete cascade,
  log_date date not null,
  done_at timestamptz not null default now(),
  unique (step_id, log_date)
);

create index routine_logs_member_date_idx on public.routine_logs (member_id, log_date);

-- RLS: each member reads and writes only her own planner rows.
alter table public.visits enable row level security;
alter table public.routines enable row level security;
alter table public.routine_steps enable row level security;
alter table public.routine_logs enable row level security;

revoke all on table public.visits, public.routines, public.routine_steps, public.routine_logs from anon, authenticated;
grant select, insert, update, delete on table public.visits, public.routines, public.routine_steps, public.routine_logs to authenticated;

create policy "visits: own rows"
  on public.visits for all to authenticated
  using (member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()));

create policy "routines: own rows"
  on public.routines for all to authenticated
  using (member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()));

-- A step must belong to one of her own routines.
create policy "routine_steps: own rows"
  on public.routine_steps for all to authenticated
  using (member_id = (select auth.uid()))
  with check (
    member_id = (select auth.uid())
    and exists (select 1 from public.routines r where r.id = routine_id and r.member_id = (select auth.uid()))
  );

-- A log must belong to one of her own steps.
create policy "routine_logs: own rows"
  on public.routine_logs for all to authenticated
  using (member_id = (select auth.uid()))
  with check (
    member_id = (select auth.uid())
    and exists (select 1 from public.routine_steps s where s.id = step_id and s.member_id = (select auth.uid()))
  );

create trigger visits_set_updated_at
  before update on public.visits
  for each row execute function public.set_updated_at();
create trigger routine_steps_set_updated_at
  before update on public.routine_steps
  for each row execute function public.set_updated_at();

-- ---- Free plan limits ------------------------------------------------------------------------

create or replace function public.enforce_routine_step_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  step_limit integer;
  active_count integer;
begin
  if not new.active or (tg_op = 'UPDATE' and old.active) then
    return new;
  end if;
  select p.max_routine_steps into step_limit
  from public.plans p
  where p.key = public.active_plan(new.member_id);
  if step_limit is null then
    return new;
  end if;
  select count(*) into active_count
  from public.routine_steps s
  where s.member_id = new.member_id and s.active and s.id <> new.id;
  if active_count >= step_limit then
    raise exception 'Your plan allows % routine steps. Upgrade for more.', step_limit
      using errcode = 'PD001';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_routine_step_limit() from public, anon, authenticated;

create trigger routine_steps_plan_limit
  before insert or update of active on public.routine_steps
  for each row execute function public.enforce_routine_step_limit();

create or replace function public.enforce_visit_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  visit_limit integer;
  tz text;
  month_count integer;
begin
  if new.status = 'cancelled' then
    return new;
  end if;
  select p.max_visits_per_month into visit_limit
  from public.plans p
  where p.key = public.active_plan(new.member_id);
  if visit_limit is null then
    return new;
  end if;
  select coalesce(pr.timezone, 'Africa/Nairobi') into tz from public.profiles pr where pr.id = new.member_id;
  -- Count her other non-cancelled visits in the same calendar month, in her own timezone.
  select count(*) into month_count
  from public.visits v
  where v.member_id = new.member_id
    and v.id <> new.id
    and v.status <> 'cancelled'
    and date_trunc('month', v.starts_at at time zone tz) = date_trunc('month', new.starts_at at time zone tz);
  if month_count >= visit_limit then
    raise exception 'Your plan allows % visits a month. Upgrade for more.', visit_limit
      using errcode = 'PD002';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_visit_limit() from public, anon, authenticated;

create trigger visits_plan_limit
  before insert or update of starts_at, status on public.visits
  for each row execute function public.enforce_visit_limit();

-- For the app: can she add one more routine step, or one more visit in the month of `at`?
create or replace function public.plan_allows(kind text, at timestamptz default now())
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  plan_row public.plans;
  tz text;
  used integer;
begin
  if me is null then
    return false;
  end if;
  select * into plan_row from public.plans p where p.key = public.active_plan(me);
  if kind = 'routine_step' then
    if plan_row.max_routine_steps is null then return true; end if;
    select count(*) into used from public.routine_steps s where s.member_id = me and s.active;
    return used < plan_row.max_routine_steps;
  elsif kind = 'visit' then
    if plan_row.max_visits_per_month is null then return true; end if;
    select coalesce(pr.timezone, 'Africa/Nairobi') into tz from public.profiles pr where pr.id = me;
    select count(*) into used
    from public.visits v
    where v.member_id = me
      and v.status <> 'cancelled'
      and date_trunc('month', v.starts_at at time zone tz) = date_trunc('month', at at time zone tz);
    return used < plan_row.max_visits_per_month;
  end if;
  return false;
end;
$$;

revoke all on function public.plan_allows(text, timestamptz) from public, anon;
grant execute on function public.plan_allows(text, timestamptz) to authenticated;
