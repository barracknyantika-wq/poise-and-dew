-- Circles content: posts, comments and reactions, plus filing reports, the 3-report rule and
-- admin moderation. A member reads content only in circles she belongs to.
-- Error codes: PD005 = a post or comment cannot be moved, PD006 = filtered word.

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  status text not null default 'published' check (status in ('published', 'pending_review', 'removed')),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);

create index posts_circle_created_idx on public.posts (circle_id, created_at desc);
create index posts_author_idx on public.posts (author_id);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  status text not null default 'published' check (status in ('published', 'pending_review', 'removed')),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);

create index comments_post_created_idx on public.comments (post_id, created_at);

create table public.reactions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment')),
  target_id uuid not null,
  kind text not null check (kind in ('heart', 'helpful', 'hug', 'sparkle')),
  created_at timestamptz not null default now(),
  unique (member_id, target_type, target_id, kind)
);

create index reactions_target_idx on public.reactions (target_type, target_id);

alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.reactions enable row level security;

revoke all on table public.posts, public.comments, public.reactions from anon, authenticated;
-- Members may set only the content; author, status and circle come from defaults and the server.
grant select, delete on table public.posts to authenticated;
grant insert (circle_id, body) on table public.posts to authenticated;
grant update (body) on table public.posts to authenticated;
grant select, delete on table public.comments to authenticated;
grant insert (post_id, body) on table public.comments to authenticated;
grant update (body) on table public.comments to authenticated;
grant select, delete on table public.reactions to authenticated;
grant insert (target_type, target_id, kind) on table public.reactions to authenticated;

-- ---- Posts -----------------------------------------------------------------------------------

create policy "posts: read in my circles"
  on public.posts for select to authenticated
  using (
    (
      status = 'published'
      and (select public.can_use_circles())
      and public.is_circle_member(circle_id)
      and not public.is_hidden_for_me(author_id, 'post', id)
    )
    or (select public.is_admin())
  );
create policy "posts: write in my circles"
  on public.posts for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and status = 'published'
    and (select public.can_use_circles())
    and public.is_circle_member(circle_id)
  );
create policy "posts: edit own"
  on public.posts for update to authenticated
  using (author_id = (select auth.uid()) and status = 'published' and (select public.can_use_circles()) and public.is_circle_member(circle_id))
  with check (author_id = (select auth.uid()));
create policy "posts: delete own"
  on public.posts for delete to authenticated
  using (author_id = (select auth.uid()));

-- ---- Comments (visible only where the post is visible to her) --------------------------------

create policy "comments: read where the post is visible"
  on public.comments for select to authenticated
  using (
    (
      status = 'published'
      and (select public.can_use_circles())
      and exists (select 1 from public.posts p where p.id = post_id)
      and not public.is_hidden_for_me(author_id, 'comment', id)
    )
    or (select public.is_admin())
  );
create policy "comments: reply where the post is visible"
  on public.comments for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and status = 'published'
    and (select public.can_use_circles())
    and exists (select 1 from public.posts p where p.id = post_id)
  );
create policy "comments: edit own"
  on public.comments for update to authenticated
  using (author_id = (select auth.uid()) and status = 'published' and (select public.can_use_circles()) and exists (select 1 from public.posts p where p.id = post_id))
  with check (author_id = (select auth.uid()));
create policy "comments: delete own"
  on public.comments for delete to authenticated
  using (author_id = (select auth.uid()));

-- ---- Reactions -------------------------------------------------------------------------------

create policy "reactions: read where the target is visible"
  on public.reactions for select to authenticated
  using (
    (select public.can_use_circles())
    and not public.is_hidden_for_me(member_id, 'reaction', id)
    and (
      (target_type = 'post' and exists (select 1 from public.posts p where p.id = target_id))
      or (target_type = 'comment' and exists (select 1 from public.comments c where c.id = target_id))
    )
  );
create policy "reactions: react where the target is visible"
  on public.reactions for insert to authenticated
  with check (
    member_id = (select auth.uid())
    and (select public.can_use_circles())
    and (
      (target_type = 'post' and exists (select 1 from public.posts p where p.id = target_id))
      or (target_type = 'comment' and exists (select 1 from public.comments c where c.id = target_id))
    )
  );
create policy "reactions: remove own"
  on public.reactions for delete to authenticated
  using (member_id = (select auth.uid()));

-- ---- Reports: file one on anything she can see -----------------------------------------------

create policy "reports: file"
  on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (select public.can_use_circles())
    and (
      target_type = 'member'
      or (target_type = 'post' and exists (select 1 from public.posts p where p.id = target_id))
      or (target_type = 'comment' and exists (select 1 from public.comments c where c.id = target_id))
    )
  );

-- ---- Triggers --------------------------------------------------------------------------------

-- A post never changes circle and a comment never changes post, not even for the server.
-- (One function per table: a shared one would reference the other table's column.)
create or replace function public.prevent_post_move()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.circle_id is distinct from old.circle_id then
    raise exception 'A post cannot be moved to another circle.' using errcode = 'PD005';
  end if;
  return new;
end;
$$;

create or replace function public.prevent_comment_move()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.post_id is distinct from old.post_id then
    raise exception 'A comment cannot be moved to another post.' using errcode = 'PD005';
  end if;
  return new;
end;
$$;

create trigger posts_prevent_move before update on public.posts
  for each row execute function public.prevent_post_move();
create trigger comments_prevent_move before update on public.comments
  for each row execute function public.prevent_comment_move();

-- Word filter before saving, and an edit stamp.
create or replace function public.filter_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.body is not distinct from old.body then
    return new;
  end if;
  if public.contains_blocked_term(new.body) then
    raise exception 'Please rephrase: your message contains words that are not allowed in Circles.'
      using errcode = 'PD006';
  end if;
  if tg_op = 'UPDATE' then
    new.edited_at = now();
  end if;
  return new;
end;
$$;

revoke all on function public.filter_content() from public, anon, authenticated;

create trigger posts_filter_content before insert or update of body on public.posts
  for each row execute function public.filter_content();
create trigger comments_filter_content before insert or update of body on public.comments
  for each row execute function public.filter_content();

-- Three reports from different members hide a post or comment for everyone until review.
create or replace function public.hide_after_three_reports()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  reporters integer;
begin
  if new.target_type not in ('post', 'comment') then
    return new;
  end if;
  select count(distinct r.reporter_id) into reporters
  from public.reports r
  where r.target_type = new.target_type and r.target_id = new.target_id;
  if reporters >= 3 then
    if new.target_type = 'post' then
      update public.posts set status = 'pending_review' where id = new.target_id and status = 'published';
    else
      update public.comments set status = 'pending_review' where id = new.target_id and status = 'published';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.hide_after_three_reports() from public, anon, authenticated;

create trigger reports_hide_after_three
  after insert on public.reports
  for each row execute function public.hide_after_three_reports();

-- ---- Moderation (admins only, every action logged) -------------------------------------------

create or replace function public.moderate(
  target_type text,
  target_id uuid,
  action text,
  note text default null,
  suspend_days integer default 7
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can moderate.' using errcode = '42501';
  end if;

  if action in ('restore', 'remove') then
    if target_type = 'post' then
      update public.posts
      set status = case when action = 'restore' then 'published' else 'removed' end
      where id = target_id;
    elsif target_type = 'comment' then
      update public.comments
      set status = case when action = 'restore' then 'published' else 'removed' end
      where id = target_id;
    else
      raise exception 'Restore and remove apply to posts and comments.' using errcode = '22023';
    end if;
  elsif action in ('suspend', 'unsuspend') then
    if target_type <> 'member' then
      raise exception 'Suspend applies to members.' using errcode = '22023';
    end if;
    update public.profiles
    set circles_suspended_until = case when action = 'suspend' then now() + make_interval(days => suspend_days) else null end
    where id = target_id;
  elsif action <> 'dismiss' then
    raise exception 'Unknown moderation action %.', action using errcode = '22023';
  end if;

  update public.reports r
  set status = case when action in ('restore', 'dismiss', 'unsuspend') then 'dismissed' else 'actioned' end,
      resolved_by = (select auth.uid()),
      resolved_at = now()
  where r.target_type = moderate.target_type and r.target_id = moderate.target_id and r.status = 'open';

  insert into public.moderation_actions (admin_id, action, target_type, target_id, note)
  values ((select auth.uid()), action, target_type, target_id, note);
end;
$$;

revoke all on function public.moderate(text, uuid, text, text, integer) from public, anon;
grant execute on function public.moderate(text, uuid, text, text, integer) to authenticated;
