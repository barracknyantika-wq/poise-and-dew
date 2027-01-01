-- Task 1.12: the profile photo is shown to other Lounge members, next to the nickname.
-- This reverses the task 1.11 rule (photo seen only by her and staff): Paula's decision.
--
-- Another member sees a photo only when all of these hold (private.avatar_visible_to_me):
--   the viewer can use the Lounge and shares a circle with the owner; the owner has a nickname,
--   an agreed profile_photo_public consent, avatar_status 'active' and show_photo_in_lounge on;
--   neither has blocked the other; and the viewer has not reported that photo.
-- The bucket stays private. Reads are per object, through a signed URL the app asks for.
-- Three reports from three members set the photo to 'hidden' until staff restore or remove it.

-- ---- Profile columns -----------------------------------------------------------------------------
alter table public.profiles
  add column show_photo_in_lounge boolean not null default true,
  add column photo_step_seen_at timestamptz,
  add column avatar_flagged_at timestamptz;

comment on column public.profiles.show_photo_in_lounge is 'Her choice: show her photo to other Lounge members (default on).';
comment on column public.profiles.photo_step_seen_at is 'When she passed the Add your photo onboarding step (added or skipped).';
comment on column public.profiles.avatar_flagged_at is 'Set when her photo is hidden by reports or removed by staff. Going back to active then needs a file uploaded after this time.';

grant update (show_photo_in_lounge, photo_step_seen_at) on table public.profiles to authenticated;

-- Members who are already past Welcome never see the new step.
update public.profiles set photo_step_seen_at = welcomed_at where welcomed_at is not null;

alter table public.profiles drop constraint profiles_avatar_status_check;
alter table public.profiles add constraint profiles_avatar_status_check
  check (avatar_status in ('none', 'active', 'removed', 'hidden'));
comment on column public.profiles.avatar_status is 'none, active, hidden (by 3 reports, until staff review) or removed (by staff, with a reason).';

-- ---- Consents and reports ------------------------------------------------------------------------
alter table public.consents drop constraint consents_kind_check;
alter table public.consents add constraint consents_kind_check
  check (kind in (
    'health_answers', 'analytics', 'community_rules', 'care', 'push_reminders',
    'profile_photo_rules', 'profile_photo_public'
  ));

alter table public.reports drop constraint reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('post', 'comment', 'member', 'profile_photo'));

alter table public.moderation_actions drop constraint moderation_actions_action_check;
alter table public.moderation_actions add constraint moderation_actions_action_check
  check (action in ('restore', 'remove', 'dismiss', 'suspend', 'unsuspend', 'remove_avatar', 'restore_avatar'));

-- ---- Who may see whose photo ---------------------------------------------------------------------
create or replace function private.avatar_visible_to_me(owner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or owner is null then false
    when owner = (select auth.uid()) or private.is_admin() then true
    else
      private.can_use_circles()
      and exists (
        select 1 from public.profiles p
        where p.id = owner
          and p.avatar_status = 'active'
          and p.avatar_path is not null
          and p.show_photo_in_lounge
      )
      and exists (select 1 from public.nicknames n where n.member_id = owner)
      and coalesce(
        (
          select c.granted from public.consents c
          where c.member_id = owner and c.kind = 'profile_photo_public'
          order by c.created_at desc, c.id desc
          limit 1
        ),
        false
      )
      and exists (
        select 1
        from public.circle_members mine
        join public.circle_members theirs on theirs.circle_id = mine.circle_id
        where mine.member_id = (select auth.uid()) and theirs.member_id = owner
      )
      and not exists (
        select 1 from public.blocks b
        where (b.blocker_id = (select auth.uid()) and b.blocked_id = owner)
           or (b.blocker_id = owner and b.blocked_id = (select auth.uid()))
      )
      and not exists (
        select 1 from public.reports r
        where r.reporter_id = (select auth.uid())
          and r.target_type = 'profile_photo'
          and r.target_id = owner
      )
  end;
$$;

comment on function private.avatar_visible_to_me(uuid) is
  'True when the caller may see this member''s profile photo (task 1.12 rule).';

-- Storage policies run as the member, so she needs EXECUTE (it answers only yes or no).
revoke all on function private.avatar_visible_to_me(uuid) from public, anon;
grant execute on function private.avatar_visible_to_me(uuid) to authenticated;

-- One object at a time: the name must be exactly {uuid}/avatar.jpg. CASE keeps the uuid cast
-- from running on any other name.
create policy "avatars: lounge members read visible photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and case
      when name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/avatar\.jpg$'
        then private.avatar_visible_to_me(split_part(name, '/', 1)::uuid)
      else false
    end
  );

-- ---- Guard: hidden is set only by reports, removed only by staff ---------------------------------
create or replace function private.guard_avatar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  member uuid := (select auth.uid());
  by_moderator boolean := coalesce(current_setting('poise.avatar_moderation', true), '') = 'on';
begin
  if member is null or by_moderator then
    return new;
  end if;

  if new.avatar_status = 'removed' and old.avatar_status is distinct from 'removed' then
    raise exception 'Only a moderator can remove a photo.' using errcode = '42501';
  end if;
  if new.avatar_status = 'hidden' and old.avatar_status is distinct from 'hidden' then
    raise exception 'Only reports or a moderator can hide a photo.' using errcode = '42501';
  end if;
  if new.avatar_path is not null and new.avatar_path <> new.id::text || '/avatar.jpg' then
    raise exception 'A profile photo must be saved as avatar.jpg in your own folder.'
      using errcode = '22023';
  end if;

  if new.avatar_status = 'none' then
    new.avatar_path := null;
  elsif new.avatar_status = 'active' then
    if new.avatar_path is null then
      raise exception 'A profile photo needs a file.' using errcode = '22023';
    end if;
    -- After a hide or a removal, only a newly uploaded file may become active again, so a
    -- reported photo cannot simply be switched back on.
    if old.avatar_flagged_at is not null and not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'avatars'
          and o.name = new.avatar_path
          and coalesce(o.updated_at, o.created_at) > old.avatar_flagged_at
      ) then
      raise exception 'Please choose a new photo.' using errcode = 'PD008';
    end if;
    if (
        select count(*) from public.avatar_changes c
        where c.member_id = new.id and c.changed_at > now() - interval '24 hours'
      ) >= 5 then
      raise exception 'You have changed your photo 5 times today. Try again tomorrow.'
        using errcode = 'PD007';
    end if;
    insert into public.avatar_changes (member_id) values (new.id);
    new.avatar_updated_at := now();
    new.avatar_removed_reason := null;
    new.avatar_flagged_at := null;
  end if;

  if new.avatar_status is distinct from old.avatar_status and new.avatar_status = 'none' then
    new.avatar_updated_at := now();
  end if;
  return new;
end;
$$;

revoke all on function private.guard_avatar() from public, anon, authenticated;

-- ---- Reports: a member may report a photo she can see; three reports hide it ---------------------
drop policy "reports: file" on public.reports;
create policy "reports: file"
  on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (select private.can_use_circles())
    and (
      target_type = 'member'
      or (target_type = 'post' and exists (select 1 from public.posts p where p.id = target_id))
      or (target_type = 'comment' and exists (select 1 from public.comments c where c.id = target_id))
      or (
        target_type = 'profile_photo'
        and target_id <> (select auth.uid())
        and private.avatar_visible_to_me(target_id)
      )
    )
  );

create or replace function public.hide_after_three_reports()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  reporters integer;
begin
  if new.target_type not in ('post', 'comment', 'profile_photo') then
    return new;
  end if;
  select count(distinct r.reporter_id) into reporters
  from public.reports r
  where r.target_type = new.target_type and r.target_id = new.target_id and r.status = 'open';
  if reporters >= 3 then
    if new.target_type = 'post' then
      update public.posts set status = 'pending_review' where id = new.target_id and status = 'published';
    elsif new.target_type = 'comment' then
      update public.comments set status = 'pending_review' where id = new.target_id and status = 'published';
    else
      perform set_config('poise.avatar_moderation', 'on', true);
      update public.profiles
      set avatar_status = 'hidden', avatar_flagged_at = clock_timestamp()
      where id = new.target_id and avatar_status = 'active';
      perform set_config('poise.avatar_moderation', 'off', true);
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.hide_after_three_reports() from public, anon, authenticated;

-- ---- Staff: remove (now also flags and closes photo reports) and restore -------------------------
create or replace function public.remove_avatar(target uuid, reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  old_path text;
begin
  if not private.is_admin() then
    raise exception 'Only moderators can remove a photo.' using errcode = '42501';
  end if;
  if reason is null or char_length(btrim(reason)) = 0 or char_length(reason) > 300 then
    raise exception 'Please give a reason of up to 300 characters.' using errcode = '22023';
  end if;

  select p.avatar_path into old_path from public.profiles p where p.id = target for update;
  if not found then
    raise exception 'No such member.' using errcode = 'P0002';
  end if;

  perform set_config('poise.avatar_moderation', 'on', true);
  update public.profiles
  set avatar_status = 'removed',
      avatar_removed_reason = btrim(reason),
      avatar_path = null,
      avatar_updated_at = now(),
      avatar_flagged_at = clock_timestamp()
  where id = target;
  perform set_config('poise.avatar_moderation', 'off', true);

  update public.reports r
  set status = 'actioned', resolved_by = (select auth.uid()), resolved_at = now()
  where r.target_type = 'profile_photo' and r.target_id = target and r.status = 'open';

  insert into public.moderation_actions (admin_id, action, target_type, target_id, note)
  values ((select auth.uid()), 'remove_avatar', 'avatar', target, btrim(reason));

  return old_path;
end;
$$;

revoke all on function public.remove_avatar(uuid, text) from public, anon;
grant execute on function public.remove_avatar(uuid, text) to authenticated;

create or replace function public.restore_avatar(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  restored integer;
begin
  if not private.is_admin() then
    raise exception 'Only moderators can restore a photo.' using errcode = '42501';
  end if;

  perform set_config('poise.avatar_moderation', 'on', true);
  update public.profiles
  set avatar_status = 'active', avatar_flagged_at = null
  where id = target and avatar_status = 'hidden' and avatar_path is not null;
  get diagnostics restored = row_count;
  perform set_config('poise.avatar_moderation', 'off', true);
  if restored = 0 then
    raise exception 'That member has no hidden photo.' using errcode = 'P0002';
  end if;

  update public.reports r
  set status = 'dismissed', resolved_by = (select auth.uid()), resolved_at = now()
  where r.target_type = 'profile_photo' and r.target_id = target and r.status = 'open';

  insert into public.moderation_actions (admin_id, action, target_type, target_id, note)
  values ((select auth.uid()), 'restore_avatar', 'avatar', target, null);
end;
$$;

revoke all on function public.restore_avatar(uuid) from public, anon;
grant execute on function public.restore_avatar(uuid) to authenticated;

-- ---- Lounge authors: nickname and, only when visible, the photo path -----------------------------
-- Answers only about members whose posts or replies the caller can already see, so it cannot be
-- used to look anyone else up. Never a real name, an email or any other column.
create or replace function public.lounge_authors(ids uuid[])
returns table (member_id uuid, nickname text, avatar_path text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := (select auth.uid());
  staff boolean := private.is_admin();
begin
  if me is null or not (staff or private.can_use_circles()) then
    raise exception 'The Lounge is not open for you.' using errcode = '42501';
  end if;
  if ids is null or cardinality(ids) > 100 then
    raise exception 'Ask for at most 100 members at a time.' using errcode = '22023';
  end if;

  return query
  select
    n.member_id,
    n.nickname,
    case when private.avatar_visible_to_me(n.member_id) then p.avatar_path end
  from public.nicknames n
  join public.profiles p on p.id = n.member_id
  where n.member_id = any (ids)
    and (
      staff
      or n.member_id = me
      or exists (
        select 1 from public.posts po
        where po.author_id = n.member_id
          and po.status = 'published'
          and private.is_circle_member(po.circle_id)
          and not private.is_hidden_for_me(po.author_id, 'post', po.id)
      )
      or exists (
        select 1
        from public.comments co
        join public.posts po on po.id = co.post_id
        where co.author_id = n.member_id
          and co.status = 'published'
          and po.status = 'published'
          and private.is_circle_member(po.circle_id)
          and not private.is_hidden_for_me(co.author_id, 'comment', co.id)
      )
    );
end;
$$;

revoke all on function public.lounge_authors(uuid[]) from public, anon;
grant execute on function public.lounge_authors(uuid[]) to authenticated;

comment on function public.lounge_authors(uuid[]) is
  'Nickname and, when the task 1.12 rule allows, the photo path of authors the caller can see.';
