-- Circles safety: blocks, reports, the word filter list and the moderation log.
-- Error code: PD006 = text contains a filtered word.

create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index blocks_blocked_idx on public.blocks (blocked_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'member')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'harassment', 'hate', 'sexual', 'misinformation', 'self_harm', 'other')),
  note text check (char_length(note) <= 300),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  -- Each member counts once per target.
  unique (reporter_id, target_type, target_id)
);

create index reports_target_idx on public.reports (target_type, target_id);
create index reports_open_idx on public.reports (created_at) where status = 'open';

create table public.moderation_terms (
  id uuid primary key default gen_random_uuid(),
  term text not null unique check (char_length(term) between 2 and 60 and term = lower(term)),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

-- Audit log of every moderation action. Insert-only.
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('restore', 'remove', 'dismiss', 'suspend', 'unsuspend')),
  target_type text not null check (target_type in ('post', 'comment', 'member')),
  target_id uuid not null,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.moderation_terms enable row level security;
alter table public.moderation_actions enable row level security;

revoke all on table public.blocks, public.reports, public.moderation_terms, public.moderation_actions from anon, authenticated;
grant select, delete on table public.blocks to authenticated;
grant insert (blocked_id) on table public.blocks to authenticated;
grant select on table public.reports to authenticated;
grant insert (target_type, target_id, reason, note) on table public.reports to authenticated;
grant select, insert, delete on table public.moderation_terms to authenticated;
grant select on table public.moderation_actions to authenticated;

-- Blocks belong to the blocker; the blocked member never sees them.
create policy "blocks: read own"
  on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "blocks: block"
  on public.blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy "blocks: unblock"
  on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- Reports: she sees her own, admins see all. Filing a report is allowed in the content
-- migration, once posts and comments exist. Resolving goes through public.moderate().
create policy "reports: read own or admin"
  on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));

create policy "moderation_terms: admins read"
  on public.moderation_terms for select to authenticated
  using ((select public.is_admin()));
create policy "moderation_terms: admins add"
  on public.moderation_terms for insert to authenticated
  with check ((select public.is_admin()));
create policy "moderation_terms: admins remove"
  on public.moderation_terms for delete to authenticated
  using ((select public.is_admin()));

create policy "moderation_actions: admins read"
  on public.moderation_actions for select to authenticated
  using ((select public.is_admin()));

-- ---- Helpers ---------------------------------------------------------------------------------

-- True when the text contains a filtered word or phrase (whole-word, any letter case).
create or replace function public.contains_blocked_term(content text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.moderation_terms t
    where lower(content) ~ ('\m' || regexp_replace(t.term, '([.^$*+?()\[\]{}|\\-])', '\\\1', 'g') || '\M')
  );
$$;

-- True when this content must not be shown to the current member: she blocked the author, the
-- author blocked her, or she reported this content.
create or replace function public.is_hidden_for_me(author uuid, content_type text, content_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_id = (select auth.uid()) and b.blocked_id = author)
       or (b.blocker_id = author and b.blocked_id = (select auth.uid()))
  )
  or exists (
    select 1 from public.reports r
    where r.reporter_id = (select auth.uid()) and r.target_type = content_type and r.target_id = content_id
  );
$$;

revoke all on function public.contains_blocked_term(text) from public, anon;
revoke all on function public.is_hidden_for_me(uuid, text, uuid) from public, anon;
grant execute on function public.contains_blocked_term(text) to authenticated;
grant execute on function public.is_hidden_for_me(uuid, text, uuid) to authenticated;

-- Nicknames pass the word filter too.
create or replace function public.filter_nickname()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.contains_blocked_term(new.nickname) then
    raise exception 'Please choose a different nickname.' using errcode = 'PD006';
  end if;
  return new;
end;
$$;

revoke all on function public.filter_nickname() from public, anon, authenticated;

create trigger nicknames_word_filter
  before insert or update of nickname on public.nicknames
  for each row execute function public.filter_nickname();
