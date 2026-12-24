-- Admins are identified by this table and RLS, never by an email in code or a client claim.
-- Rows are added by the service role (SQL editor or an Edge Function), never from a client.

create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now()
);

comment on table public.admin_users is 'Who may use the admin dashboard. Written only by the service role.';

alter table public.admin_users enable row level security;

-- True when the signed-in user has a row in admin_users.
-- security definer so policies on other tables can call it without exposing admin_users.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Least privilege: anon gets nothing, signed-in users may only read (and RLS narrows that).
revoke all on table public.admin_users from anon, authenticated;
grant select on table public.admin_users to authenticated;

create policy "admin_users: read own row, admins read all"
  on public.admin_users
  for select
  to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
