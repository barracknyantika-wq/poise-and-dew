-- Task 1.5: visit venues and Care (private health appointments, Pro, behind the care flag).
-- Care is health data: owner only, its own consent, never admins, never the Lounge or analytics.
-- Error code: PD007 = Care is not available (flag off, plan without Care, or no Care consent).

-- ---- Visit venue ---------------------------------------------------------------------------
alter table public.visits rename column place to venue_name;
alter table public.visits rename constraint visits_place_check to visits_venue_name_check;
alter table public.visits
  add column venue_area text check (char_length(venue_area) <= 80);

comment on column public.visits.venue_name is 'Salon or clinic name, optional free text.';
comment on column public.visits.venue_area is 'Town or place, optional free text.';

-- ---- Switches, plans and consent kinds -----------------------------------------------------
alter table public.feature_flags drop constraint feature_flags_key_check;
alter table public.feature_flags
  add constraint feature_flags_key_check check (key in ('circles', 'trivia', 'care'));
insert into public.feature_flags (key, enabled) values ('care', false);

alter table public.plans add column care_access boolean not null default false;
update public.plans set care_access = true where key = 'pro';

alter table public.consents drop constraint consents_kind_check;
alter table public.consents
  add constraint consents_kind_check
  check (kind in ('health_answers', 'analytics', 'community_rules', 'care'));

-- has_consent() takes her latest row by created_at. now() is fixed per transaction, so a grant and
-- a withdrawal saved in one transaction tied; clock_timestamp() orders them as they happened.
alter table public.consents alter column created_at set default clock_timestamp();

-- Admins keep reading consent records, except Care: even "she uses Care" is a health hint.
drop policy "consents: read own or admin" on public.consents;
create policy "consents: read own, or admin except care"
  on public.consents for select to authenticated
  using (member_id = (select auth.uid()) or (kind <> 'care' and (select public.is_admin())));

-- ---- Reminders -----------------------------------------------------------------------------
alter table public.reminders drop constraint reminders_target_type_check;
alter table public.reminders
  add constraint reminders_target_type_check
  check (target_type in ('visit', 'routine_step', 'rebooking', 'renewal', 'care_appointment'));

-- For the reminder engine (task 4.1): appointments with a fixed time ignore quiet hours.
create or replace function public.reminder_respects_quiet_hours(target_type text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select target_type not in ('visit', 'care_appointment');
$$;

revoke all on function public.reminder_respects_quiet_hours(text) from public, anon;
grant execute on function public.reminder_respects_quiet_hours(text) to authenticated;

-- ---- Care appointments ---------------------------------------------------------------------
create table public.care_appointments (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  condition text not null check (
    condition in ('psoriasis', 'eczema', 'acne', 'hyperpigmentation', 'keloids', 'hair_loss', 'other')
  ),
  facility_name text not null check (char_length(facility_name) between 1 and 120),
  facility_area text check (char_length(facility_area) <= 80),
  doctor_name text check (char_length(doctor_name) <= 80),
  starts_at timestamptz not null,
  notes text check (char_length(notes) <= 1000),
  prescription_notes text check (char_length(prescription_notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.care_appointments is 'Care (Pro): health data. Owner only, never admins, never the Lounge or analytics. Needs a granted care consent to add or edit.';

create index care_appointments_member_starts_idx on public.care_appointments (member_id, starts_at);

-- Can she add a Care appointment right now? (flag on, plan with Care, current Care consent)
create or replace function public.can_add_care()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and public.feature_enabled('care')
    and coalesce(
      (select p.care_access from public.plans p where p.key = public.active_plan((select auth.uid()))),
      false
    )
    and public.has_consent('care');
$$;

revoke all on function public.can_add_care() from public, anon;
grant execute on function public.can_add_care() to authenticated;

alter table public.care_appointments enable row level security;
revoke all on table public.care_appointments from anon, authenticated;
grant select, insert, update, delete on table public.care_appointments to authenticated;

create policy "care_appointments: read own"
  on public.care_appointments for select to authenticated
  using (member_id = (select auth.uid()));
create policy "care_appointments: insert own when Care is available"
  on public.care_appointments for insert to authenticated
  with check (member_id = (select auth.uid()) and (select public.can_add_care()));
-- Edits need a current consent, not a current plan: she can still correct an entry after Pro lapses.
create policy "care_appointments: update own with consent"
  on public.care_appointments for update to authenticated
  using (member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()) and (select public.has_consent('care')));
create policy "care_appointments: delete own"
  on public.care_appointments for delete to authenticated
  using (member_id = (select auth.uid()));

create trigger care_appointments_set_updated_at
  before update on public.care_appointments
  for each row execute function public.set_updated_at();

-- A clear error before RLS: say why Care is unavailable. Server contexts (no auth.uid()) skip it.
create or replace function public.enforce_care_available()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if not public.can_add_care() then
    raise exception 'Care is not available: it needs the Pro plan and your Care consent.'
      using errcode = 'PD007';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_care_available() from public, anon, authenticated;

create trigger care_appointments_available
  before insert on public.care_appointments
  for each row execute function public.enforce_care_available();

-- Deleting an appointment deletes its reminders (reminders.target_id has no foreign key).
create or replace function public.delete_care_reminders()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.reminders r
  where r.target_type = 'care_appointment' and r.target_id = old.id;
  return old;
end;
$$;

revoke all on function public.delete_care_reminders() from public, anon, authenticated;

create trigger care_appointments_delete_reminders
  after delete on public.care_appointments
  for each row execute function public.delete_care_reminders();
