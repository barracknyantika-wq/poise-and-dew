-- Core: push devices (FCM tokens) and notification preferences.

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  fcm_token text not null unique check (char_length(fcm_token) between 1 and 4096),
  platform text not null default 'android' check (platform in ('android', 'web')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index devices_member_idx on public.devices (member_id);

alter table public.devices enable row level security;
revoke all on table public.devices from anon, authenticated;
grant select, insert, update, delete on table public.devices to authenticated;

create policy "devices: read own"
  on public.devices for select to authenticated
  using (member_id = (select auth.uid()));
create policy "devices: insert own"
  on public.devices for insert to authenticated
  with check (member_id = (select auth.uid()));
create policy "devices: update own"
  on public.devices for update to authenticated
  using (member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()));
create policy "devices: delete own"
  on public.devices for delete to authenticated
  using (member_id = (select auth.uid()));

-- One row per member, created with the profile. Quiet hours are local times in her timezone.
create table public.notification_prefs (
  member_id uuid primary key references public.profiles (id) on delete cascade,
  visits_enabled boolean not null default true,
  routines_enabled boolean not null default true,
  rebooking_enabled boolean not null default true,
  quiet_hours_enabled boolean not null default true,
  quiet_start time not null default '22:00',
  quiet_end time not null default '07:00',
  updated_at timestamptz not null default now()
);

alter table public.notification_prefs enable row level security;
revoke all on table public.notification_prefs from anon, authenticated;
grant select on table public.notification_prefs to authenticated;
grant update (
  visits_enabled, routines_enabled, rebooking_enabled, quiet_hours_enabled, quiet_start, quiet_end
) on table public.notification_prefs to authenticated;

create policy "notification_prefs: read own"
  on public.notification_prefs for select to authenticated
  using (member_id = (select auth.uid()));
create policy "notification_prefs: update own"
  on public.notification_prefs for update to authenticated
  using (member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()));

create trigger notification_prefs_set_updated_at
  before update on public.notification_prefs
  for each row execute function public.set_updated_at();

create or replace function public.create_notification_prefs()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notification_prefs (member_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

revoke all on function public.create_notification_prefs() from public, anon, authenticated;

create trigger profiles_create_notification_prefs
  after insert on public.profiles
  for each row execute function public.create_notification_prefs();
