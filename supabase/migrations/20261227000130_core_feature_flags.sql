-- Core: server-enforced feature switches. Circles and Trivia ship off and are switched on
-- from the admin app without a new build. Every Circles and Trivia policy checks them.

create table public.feature_flags (
  key text primary key check (key in ('circles', 'trivia')),
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

insert into public.feature_flags (key, enabled) values ('circles', false), ('trivia', false);

alter table public.feature_flags enable row level security;
revoke all on table public.feature_flags from anon, authenticated;
grant select on table public.feature_flags to anon, authenticated;
grant update (enabled) on table public.feature_flags to authenticated;

create policy "feature_flags: anyone reads"
  on public.feature_flags for select to anon, authenticated
  using (true);
create policy "feature_flags: admins update"
  on public.feature_flags for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create or replace function public.stamp_feature_flag()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  new.updated_by = (select auth.uid());
  return new;
end;
$$;

create trigger feature_flags_stamp
  before update on public.feature_flags
  for each row execute function public.stamp_feature_flag();

create or replace function public.feature_enabled(flag text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select f.enabled from public.feature_flags f where f.key = flag), false);
$$;

revoke all on function public.feature_enabled(text) from public;
grant execute on function public.feature_enabled(text) to anon, authenticated;
