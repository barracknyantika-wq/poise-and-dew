-- Money: plans, subscriptions and payments. Subscriptions and payments are written only by the
-- service role (Paystack Edge Functions); members and admins can read, never write.

create table public.plans (
  key text primary key check (key in ('essential', 'member', 'pro')),
  name text not null check (char_length(name) <= 40),
  -- Null until Paula confirms prices in KES.
  price_kes_monthly integer check (price_kes_monthly > 0),
  -- Null means unlimited.
  max_routine_steps integer check (max_routine_steps > 0),
  max_visits_per_month integer check (max_visits_per_month > 0),
  trivia_tier text not null check (trivia_tier in ('free', 'member', 'pro')),
  circles_access boolean not null default false,
  rank smallint not null unique,
  updated_at timestamptz not null default now()
);

insert into public.plans (key, name, max_routine_steps, max_visits_per_month, trivia_tier, circles_access, rank) values
  ('essential', 'Essential', 6, 4, 'free', false, 0),
  ('member', 'Member', null, null, 'member', true, 1),
  ('pro', 'Pro', null, null, 'pro', true, 2);

alter table public.plans enable row level security;
revoke all on table public.plans from anon, authenticated;
grant select on table public.plans to anon, authenticated;
grant update (name, price_kes_monthly, max_routine_steps, max_visits_per_month) on table public.plans to authenticated;

create policy "plans: anyone reads"
  on public.plans for select to anon, authenticated
  using (true);
create policy "plans: admins update"
  on public.plans for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create trigger plans_set_updated_at
  before update on public.plans
  for each row execute function public.set_updated_at();

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  plan_key text not null references public.plans (key),
  status text not null check (status in ('pending', 'active', 'cancelled', 'expired')),
  channel text check (channel in ('card', 'mpesa')),
  provider text not null default 'paystack',
  provider_subscription_code text check (char_length(provider_subscription_code) <= 120),
  current_period_end timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index subscriptions_member_idx on public.subscriptions (member_id, current_period_end desc);

alter table public.subscriptions enable row level security;
revoke all on table public.subscriptions from anon, authenticated;
grant select on table public.subscriptions to authenticated;

create policy "subscriptions: read own or admin"
  on public.subscriptions for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  -- Paystack transaction reference: the idempotency key for the webhook.
  reference text not null unique check (char_length(reference) between 1 and 120),
  member_id uuid not null references public.profiles (id) on delete cascade,
  plan_key text not null references public.plans (key),
  amount_kes integer not null check (amount_kes >= 0),
  currency text not null default 'KES' check (currency = 'KES'),
  channel text check (channel in ('card', 'mpesa')),
  status text not null check (status in ('pending', 'success', 'failed', 'abandoned')),
  -- The verified webhook body, kept for audit. Not readable by members or admins through the API.
  raw_payload jsonb,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index payments_member_idx on public.payments (member_id, created_at desc);

alter table public.payments enable row level security;
revoke all on table public.payments from anon, authenticated;
grant select (id, reference, member_id, plan_key, amount_kes, currency, channel, status, paid_at, created_at)
  on table public.payments to authenticated;

create policy "payments: read own or admin"
  on public.payments for select to authenticated
  using (member_id = (select auth.uid()) or (select public.is_admin()));

-- The member's plan right now: her best active or cancelled subscription whose period (plus a
-- 3 day grace) has not ended; otherwise Essential. Only for herself, admins, or server contexts.
create or replace function public.active_plan(uid uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller uuid := (select auth.uid());
  result text;
begin
  if caller is not null and caller is distinct from uid and not public.is_admin() then
    return null;
  end if;
  select s.plan_key into result
  from public.subscriptions s
  join public.plans p on p.key = s.plan_key
  where s.member_id = uid
    and s.status in ('active', 'cancelled')
    and s.current_period_end + interval '3 days' > now()
  order by p.rank desc
  limit 1;
  return coalesce(result, 'essential');
end;
$$;

revoke all on function public.active_plan(uuid) from public, anon;
grant execute on function public.active_plan(uuid) to authenticated;
