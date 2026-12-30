-- Account deletion (task 1.4b, Google Play requirement; Care makes it urgent).
-- Called only by the delete-account Edge Function with the service role, after it has verified
-- the caller's session and cancelled any Paystack subscription. Deletes exactly one member.
-- It lives in public because the Edge Function reaches the database through the API, but only
-- service_role may execute it (docs/DECISIONS.md, database function exposure).

-- A minimal record that a deletion happened: no member id, no personal data. The id is a random
-- reference shown to her at the end, so support can confirm "yes, that was done".
create table public.account_deletions (
  id uuid primary key default gen_random_uuid(),
  deleted_at timestamptz not null default now()
);

comment on table public.account_deletions is 'One row per deleted account: a random reference and a time. No personal data. Written only by delete_account().';

alter table public.account_deletions enable row level security;
revoke all on table public.account_deletions from anon, authenticated;
grant select on table public.account_deletions to authenticated;

create policy "account_deletions: admins read"
  on public.account_deletions for select to authenticated
  using ((select private.is_admin()));

create or replace function public.delete_account(target uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  post_ids uuid[];
  comment_ids uuid[];
  reference uuid;
begin
  if target is null or not exists (select 1 from auth.users u where u.id = target) then
    raise exception 'No account to delete.' using errcode = 'P0002';
  end if;

  -- Rows that point at her through a generic target_id (no foreign key, so no cascade):
  -- other members' reactions and reports on her posts, on her replies, and on replies under
  -- her posts (those replies go with her posts), and reports about her as a member.
  select coalesce(array_agg(p.id), '{}') into post_ids from public.posts p where p.author_id = target;
  select coalesce(array_agg(c.id), '{}') into comment_ids
  from public.comments c
  where c.author_id = target or c.post_id = any (post_ids);

  delete from public.reactions r
  where (r.target_type = 'post' and r.target_id = any (post_ids))
     or (r.target_type = 'comment' and r.target_id = any (comment_ids));

  delete from public.reports r
  where (r.target_type = 'post' and r.target_id = any (post_ids))
     or (r.target_type = 'comment' and r.target_id = any (comment_ids))
     or (r.target_type = 'member' and r.target_id = target);

  -- Everything else goes through the foreign keys: profile, survey and health answers, consents,
  -- devices, preferences, subscriptions, payments, visits, routines, logs, reminders, Care
  -- appointments (their reminders too), nickname, memberships, posts, replies, reactions,
  -- reports she filed, blocks either way, trivia progress. Lounge content is deleted, not
  -- anonymised. The moderation log keeps its rows; their target id now points at no one.
  delete from auth.users u where u.id = target;

  insert into public.account_deletions default values returning id into reference;
  return reference;
end;
$$;

revoke all on function public.delete_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_account(uuid) to service_role;
