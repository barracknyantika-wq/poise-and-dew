-- Move two RLS helpers out of the API. Functions in `public` are callable over /rest/v1/rpc;
-- called directly, these two would leak information:
--   is_hidden_for_me(author, ...)  -> a member could detect that someone blocked her
--   contains_blocked_term(text)    -> anyone signed in could probe the word filter list
-- The `private` schema is not exposed by the API. Moving a function keeps its identity, so the
-- RLS policies that use is_hidden_for_me keep working; the filter triggers are re-pointed below.
-- (Raised by Supabase's database advisors on the linked project, 28 Dec 2026.)

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

alter function public.is_hidden_for_me(uuid, text, uuid) set schema private;
alter function public.contains_blocked_term(text) set schema private;

-- Policies call is_hidden_for_me as the querying member, so she still needs EXECUTE; the word
-- filter runs only inside security definer triggers, so members do not.
revoke all on function private.is_hidden_for_me(uuid, text, uuid) from public, anon;
grant execute on function private.is_hidden_for_me(uuid, text, uuid) to authenticated;
revoke all on function private.contains_blocked_term(text) from public, anon, authenticated;

create or replace function public.filter_nickname()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.contains_blocked_term(new.nickname) then
    raise exception 'Please choose a different nickname.' using errcode = 'PD006';
  end if;
  return new;
end;
$$;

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
  if private.contains_blocked_term(new.body) then
    raise exception 'Please rephrase: your message contains words that are not allowed in Circles.'
      using errcode = 'PD006';
  end if;
  if tg_op = 'UPDATE' then
    new.edited_at = now();
  end if;
  return new;
end;
$$;
