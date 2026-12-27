-- Core: welcome survey answers, health answers (optional, behind consent) and consents.
-- Survey values are the prototype's option keys; the survey's wording is locked client content.

create table public.survey_answers (
  member_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  skin_type text check (char_length(skin_type) <= 40),
  hair_type text check (char_length(hair_type) <= 40),
  hair_porosity text check (char_length(hair_porosity) <= 40),
  scalp_type text check (char_length(scalp_type) <= 40),
  nail_type text check (char_length(nail_type) <= 40),
  hair_frequency text check (char_length(hair_frequency) <= 40),
  nail_frequency text check (char_length(nail_frequency) <= 40),
  goals text[] not null default '{}' check (cardinality(goals) <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.survey_answers is 'Non-health welcome survey answers. Admins may read; health answers live in health_answers.';

alter table public.survey_answers enable row level security;
revoke all on table public.survey_answers from anon, authenticated;
grant select, insert, update, delete on table public.survey_answers to authenticated;

create policy "survey_answers: read own or admin"
  on public.survey_answers for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));
create policy "survey_answers: insert own"
  on public.survey_answers for insert to authenticated
  with check (member_id = (select auth.uid()));
create policy "survey_answers: update own"
  on public.survey_answers for update to authenticated
  using (member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()));
create policy "survey_answers: delete own"
  on public.survey_answers for delete to authenticated
  using (member_id = (select auth.uid()));

create trigger survey_answers_set_updated_at
  before update on public.survey_answers
  for each row execute function public.set_updated_at();

-- Consents: append-only. A withdrawal is a new row with granted = false.
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('health_answers', 'analytics', 'community_rules')),
  granted boolean not null,
  wording_version text not null check (char_length(wording_version) between 1 and 20),
  created_at timestamptz not null default now()
);

create index consents_member_kind_idx on public.consents (member_id, kind, created_at desc);

alter table public.consents enable row level security;
revoke all on table public.consents from anon, authenticated;
grant select, insert on table public.consents to authenticated;

create policy "consents: read own or admin"
  on public.consents for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));
create policy "consents: insert own"
  on public.consents for insert to authenticated
  with check (member_id = (select auth.uid()));

-- Her latest choice for a kind of consent (false when she never chose).
create or replace function public.has_consent(consent_kind text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select c.granted
      from public.consents c
      where c.member_id = (select auth.uid()) and c.kind = consent_kind
      order by c.created_at desc, c.id desc
      limit 1
    ),
    false
  );
$$;

revoke all on function public.has_consent(text) from public, anon;
grant execute on function public.has_consent(text) to authenticated;

-- Health answers: optional, readable only by her (no admin access), stored only with consent.
create table public.health_answers (
  member_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  conditions text[] not null default '{}' check (cardinality(conditions) <= 12),
  note text check (char_length(note) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.health_answers is 'Optional health answers. Owner only, never admins, never Circles. Requires a granted health_answers consent.';

alter table public.health_answers enable row level security;
revoke all on table public.health_answers from anon, authenticated;
grant select, insert, update, delete on table public.health_answers to authenticated;

create policy "health_answers: read own"
  on public.health_answers for select to authenticated
  using (member_id = (select auth.uid()));
create policy "health_answers: insert own with consent"
  on public.health_answers for insert to authenticated
  with check (member_id = (select auth.uid()) and (select public.has_consent('health_answers')));
create policy "health_answers: update own with consent"
  on public.health_answers for update to authenticated
  using (member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()) and (select public.has_consent('health_answers')));
create policy "health_answers: delete own"
  on public.health_answers for delete to authenticated
  using (member_id = (select auth.uid()));

create trigger health_answers_set_updated_at
  before update on public.health_answers
  for each row execute function public.set_updated_at();

-- Withdrawing health consent deletes her health answers straight away.
create or replace function public.on_consent_withdrawn()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'health_answers' and not new.granted then
    delete from public.health_answers where member_id = new.member_id;
  end if;
  return new;
end;
$$;

revoke all on function public.on_consent_withdrawn() from public, anon, authenticated;

create trigger consents_withdrawal
  after insert on public.consents
  for each row execute function public.on_consent_withdrawn();
