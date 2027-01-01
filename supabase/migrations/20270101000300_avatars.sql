-- Task 1.11: a strict, private profile picture.
-- The photo lives in the private "avatars" bucket at exactly {member id}/avatar.jpg. It is seen
-- only by her and by staff (any admin_users row, private.is_admin()), never by other members and
-- never publicly. The app re-encodes every photo to a 512 x 512 JPEG before upload, so nothing
-- from the original file (EXIF, GPS) reaches the server.
-- Moderator removal: public.remove_avatar() does the database side; the remove-avatar Edge
-- Function deletes the file through the Storage API (SQL may not delete storage objects).

-- ---- Profile columns -----------------------------------------------------------------------------
alter table public.profiles
  add column avatar_path text,
  add column avatar_status text not null default 'none'
    check (avatar_status in ('none', 'active', 'removed')),
  add column avatar_removed_reason text check (char_length(avatar_removed_reason) <= 300),
  add column avatar_updated_at timestamptz;

comment on column public.profiles.avatar_path is 'Storage path in the avatars bucket: exactly {id}/avatar.jpg, or null.';
comment on column public.profiles.avatar_status is 'none, active, or removed (by a moderator, with a reason).';

-- She may set her photo and its status; the reason and the time are set only by the database.
grant update (avatar_path, avatar_status) on table public.profiles to authenticated;

-- ---- Changes log (5 a day) -----------------------------------------------------------------------
create table public.avatar_changes (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  changed_at timestamptz not null default now()
);

comment on table public.avatar_changes is 'One row per profile photo set. Drives the 5 changes per 24 hours limit. Written only by the database.';

create index avatar_changes_member_time on public.avatar_changes (member_id, changed_at desc);

alter table public.avatar_changes enable row level security;
revoke all on table public.avatar_changes from anon, authenticated;
grant select on table public.avatar_changes to authenticated;

create policy "avatar_changes: read own"
  on public.avatar_changes for select to authenticated
  using (member_id = (select auth.uid()));

-- True while she has changed her photo fewer than 5 times in the last 24 hours.
create or replace function private.avatar_quota_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (
    select count(*)
    from public.avatar_changes c
    where c.member_id = (select auth.uid()) and c.changed_at > now() - interval '24 hours'
  ) < 5;
$$;

revoke all on function private.avatar_quota_ok() from public, anon;
grant execute on function private.avatar_quota_ok() to authenticated;

-- ---- Guard: what a member may do with the avatar columns ----------------------------------------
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
  -- Seeds, migrations and the service role have no member session; moderators go through
  -- remove_avatar(), which sets the flag. Only a member's own update is checked.
  if member is null or by_moderator then
    return new;
  end if;

  if new.avatar_status = 'removed' and old.avatar_status is distinct from 'removed' then
    raise exception 'Only a moderator can remove a photo.' using errcode = '42501';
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
    -- The trigger fires only when her update sets the photo columns, so each one is a new photo.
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
  end if;

  if new.avatar_status is distinct from old.avatar_status and new.avatar_status = 'none' then
    new.avatar_updated_at := now();
  end if;
  return new;
end;
$$;

revoke all on function private.guard_avatar() from public, anon, authenticated;

create trigger profiles_guard_avatar
  before update of avatar_path, avatar_status on public.profiles
  for each row execute function private.guard_avatar();

-- ---- Consents and the moderation log ------------------------------------------------------------
alter table public.consents drop constraint consents_kind_check;
alter table public.consents add constraint consents_kind_check
  check (kind in ('health_answers', 'analytics', 'community_rules', 'care', 'push_reminders', 'profile_photo_rules'));

alter table public.moderation_actions drop constraint moderation_actions_action_check;
alter table public.moderation_actions add constraint moderation_actions_action_check
  check (action in ('restore', 'remove', 'dismiss', 'suspend', 'unsuspend', 'remove_avatar'));
alter table public.moderation_actions drop constraint moderation_actions_target_type_check;
alter table public.moderation_actions add constraint moderation_actions_target_type_check
  check (target_type in ('post', 'comment', 'member', 'avatar'));

-- ---- remove_avatar: staff only -------------------------------------------------------------------
-- Returns the storage path that was in use (or null), so the remove-avatar Edge Function can
-- delete the file through the Storage API.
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
      avatar_updated_at = now()
  where id = target;
  perform set_config('poise.avatar_moderation', 'off', true);

  insert into public.moderation_actions (admin_id, action, target_type, target_id, note)
  values ((select auth.uid()), 'remove_avatar', 'avatar', target, btrim(reason));

  return old_path;
end;
$$;

revoke all on function public.remove_avatar(uuid, text) from public, anon;
grant execute on function public.remove_avatar(uuid, text) to authenticated;

-- ---- Storage: the private avatars bucket ---------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg'])
on conflict (id) do update
set public = false,
    file_size_limit = 2097152,
    allowed_mime_types = array['image/jpeg'];

-- A member: only her own {uid}/avatar.jpg. Writing also needs the picture rules consent and
-- the daily quota. Staff may read any avatar. Nobody else, and no public access.
create policy "avatars: member reads own"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');

create policy "avatars: staff read"
  on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (select private.is_admin()));

create policy "avatars: member uploads own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and name = (select auth.uid())::text || '/avatar.jpg'
    and (select private.has_consent('profile_photo_rules'))
    and (select private.avatar_quota_ok())
  );

create policy "avatars: member replaces own"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg')
  with check (
    bucket_id = 'avatars'
    and name = (select auth.uid())::text || '/avatar.jpg'
    and (select private.has_consent('profile_photo_rules'))
    and (select private.avatar_quota_ok())
  );

create policy "avatars: member deletes own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');
