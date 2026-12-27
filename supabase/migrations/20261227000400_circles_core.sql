-- Circles: the circles themselves, private memberships, nicknames, and the access helpers.
-- Every Circles policy requires can_use_circles(): the circles flag on, a plan with Circles
-- (with the 3 day grace) and no suspension. Members are shown by nickname only.
-- Error codes: PD003 = nickname changed within 30 days, PD004 = nickname looks like her real name.

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 1 and 60),
  description text check (char_length(description) <= 200),
  -- Survey category the system circle comes from. Never Conditions (health).
  category text not null check (category in ('everyone', 'skin', 'hair', 'nails', 'goals', 'custom')),
  source text not null default 'admin' check (source in ('system', 'admin')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.circles (slug, name, description, category, source, sort_order) values
  ('everyone', 'Everyone', 'For every member of Poise and Dew.', 'everyone', 'system', 0),
  ('skin', 'Skin', 'Skin care routines, products and questions.', 'skin', 'system', 1),
  ('hair', 'Hair', 'Hair care for every pattern and porosity.', 'hair', 'system', 2),
  ('nails', 'Nails', 'Natural, gel and everything nails.', 'nails', 'system', 3),
  ('goals', 'Goals', 'Glow goals, habits and encouragement.', 'goals', 'system', 4);

create table public.nicknames (
  member_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  nickname text not null check (
    char_length(nickname) between 3 and 24 and nickname ~ '^[A-Za-z0-9][A-Za-z0-9._-]*$'
  ),
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Unique regardless of letter case.
create unique index nicknames_nickname_lower_idx on public.nicknames (lower(nickname));

create table public.circle_members (
  circle_id uuid not null references public.circles (id) on delete cascade,
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (circle_id, member_id)
);

create index circle_members_member_idx on public.circle_members (member_id);

-- ---- Access helpers --------------------------------------------------------------------------

create or replace function public.can_use_circles()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and public.feature_enabled('circles')
    and coalesce(
      (select p.circles_access from public.plans p where p.key = public.active_plan((select auth.uid()))),
      false
    )
    and coalesce(
      (select pr.circles_suspended_until is null or pr.circles_suspended_until <= now()
       from public.profiles pr where pr.id = (select auth.uid())),
      false
    );
$$;

create or replace function public.is_circle_member(circle uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.circle_members m
    where m.circle_id = circle and m.member_id = (select auth.uid())
  );
$$;

-- How many members a circle has. Members never see who, only how many.
create or replace function public.circle_member_count(circle uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.can_use_circles() or public.is_admin()
      then (select count(*)::integer from public.circle_members m where m.circle_id = circle)
    else null
  end;
$$;

revoke all on function public.can_use_circles() from public, anon;
revoke all on function public.is_circle_member(uuid) from public, anon;
revoke all on function public.circle_member_count(uuid) from public, anon;
grant execute on function public.can_use_circles() to authenticated;
grant execute on function public.is_circle_member(uuid) to authenticated;
grant execute on function public.circle_member_count(uuid) to authenticated;

-- ---- RLS -------------------------------------------------------------------------------------

alter table public.circles enable row level security;
alter table public.nicknames enable row level security;
alter table public.circle_members enable row level security;

revoke all on table public.circles, public.nicknames, public.circle_members from anon, authenticated;
grant select on table public.circles to authenticated;
grant insert, update, delete on table public.circles to authenticated;
grant select on table public.nicknames to authenticated;
grant insert (nickname) on table public.nicknames to authenticated;
grant update (nickname) on table public.nicknames to authenticated;
grant select, delete on table public.circle_members to authenticated;
grant insert (circle_id) on table public.circle_members to authenticated;

create policy "circles: members with access read active circles"
  on public.circles for select to authenticated
  using (((select public.can_use_circles()) and is_active) or (select public.is_admin()));
create policy "circles: admins insert"
  on public.circles for insert to authenticated
  with check ((select public.is_admin()));
create policy "circles: admins update"
  on public.circles for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "circles: admins delete"
  on public.circles for delete to authenticated
  using ((select public.is_admin()));

-- Nicknames are the public pseudonym inside Circles: visible to members with access.
create policy "nicknames: read own or with circles access"
  on public.nicknames for select to authenticated
  using (member_id = (select auth.uid()) or (select public.can_use_circles()) or (select public.is_admin()));
create policy "nicknames: choose own"
  on public.nicknames for insert to authenticated
  with check (member_id = (select auth.uid()));
create policy "nicknames: change own"
  on public.nicknames for update to authenticated
  using (member_id = (select auth.uid()))
  with check (member_id = (select auth.uid()));

-- Memberships are private: she sees only her own. Joining needs access, a nickname and the
-- community rules accepted.
create policy "circle_members: read own"
  on public.circle_members for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));
create policy "circle_members: join"
  on public.circle_members for insert to authenticated
  with check (
    member_id = (select auth.uid())
    and (select public.can_use_circles())
    and exists (select 1 from public.nicknames n where n.member_id = (select auth.uid()))
    and (select public.has_consent('community_rules'))
    and exists (select 1 from public.circles c where c.id = circle_id and c.is_active)
  );
create policy "circle_members: leave"
  on public.circle_members for delete to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));

-- ---- Nickname rules --------------------------------------------------------------------------

create or replace function public.enforce_nickname_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  real_name text;
  part text;
begin
  new.nickname = btrim(new.nickname);
  if tg_op = 'UPDATE' then
    if new.nickname is not distinct from old.nickname then
      return new;
    end if;
    if old.changed_at > now() - interval '30 days' then
      raise exception 'You can change your nickname once every 30 days.' using errcode = 'PD003';
    end if;
    new.changed_at = now();
  end if;
  select pr.display_name into real_name from public.profiles pr where pr.id = new.member_id;
  foreach part in array regexp_split_to_array(coalesce(lower(real_name), ''), '\s+') loop
    if char_length(part) >= 3 and position(part in lower(new.nickname)) > 0 then
      raise exception 'Please choose a nickname that is not your real name.' using errcode = 'PD004';
    end if;
  end loop;
  return new;
end;
$$;

revoke all on function public.enforce_nickname_rules() from public, anon, authenticated;

create trigger nicknames_rules
  before insert or update of nickname on public.nicknames
  for each row execute function public.enforce_nickname_rules();
