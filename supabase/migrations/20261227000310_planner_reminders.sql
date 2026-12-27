-- Planner: reminders (written by the server, read by the member) and rebooking intervals
-- (admin editable). Scheduling itself (pg_cron, FCM) is task 4.1.

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('visit', 'routine_step', 'rebooking', 'renewal')),
  target_id uuid not null,
  -- Minutes before the target time (visits: 1440 and 60); 0 for routine steps.
  offset_minutes integer not null default 0 check (offset_minutes >= 0),
  -- The day the target falls on, so recurring routine reminders get one row per day.
  occurrence_date date not null,
  fire_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'cancelled', 'failed')),
  attempts smallint not null default 0,
  sent_at timestamptz,
  last_error text check (char_length(last_error) <= 500),
  created_at timestamptz not null default now(),
  -- One reminder per target, offset and day: a reschedule updates or cancels this row cleanly.
  unique (target_type, target_id, offset_minutes, occurrence_date)
);

create index reminders_due_idx on public.reminders (fire_at) where status = 'pending';
create index reminders_member_idx on public.reminders (member_id, fire_at);

alter table public.reminders enable row level security;
revoke all on table public.reminders from anon, authenticated;
grant select on table public.reminders to authenticated;

create policy "reminders: read own"
  on public.reminders for select to authenticated
  using (member_id = (select auth.uid()));

-- How often each service type is usually rebooked. Empty until the rules engine (task 3.2)
-- proposes values and Paula confirms them; admins edit them in the admin app.
create table public.rebooking_intervals (
  service_type text primary key check (char_length(service_type) between 1 and 60),
  label text not null check (char_length(label) between 1 and 80),
  interval_days integer not null check (interval_days between 1 and 365),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.rebooking_intervals enable row level security;
revoke all on table public.rebooking_intervals from anon, authenticated;
grant select, insert, update, delete on table public.rebooking_intervals to authenticated;

create policy "rebooking_intervals: members read"
  on public.rebooking_intervals for select to authenticated
  using (true);
create policy "rebooking_intervals: admins insert"
  on public.rebooking_intervals for insert to authenticated
  with check ((select public.is_admin()));
create policy "rebooking_intervals: admins update"
  on public.rebooking_intervals for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "rebooking_intervals: admins delete"
  on public.rebooking_intervals for delete to authenticated
  using ((select public.is_admin()));

create trigger rebooking_intervals_set_updated_at
  before update on public.rebooking_intervals
  for each row execute function public.set_updated_at();
