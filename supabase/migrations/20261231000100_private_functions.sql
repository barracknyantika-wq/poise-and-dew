-- Function exposure hardening (Supabase Security Advisor, 12 warnings, 30 Dec 2026).
-- Every function in `public` is callable over /rest/v1/rpc by whoever holds EXECUTE. Helpers used
-- only by RLS policies and other functions move to `private`, which the API does not expose.
-- Moving a function keeps its identity, so policies follow it; function bodies that name a helper
-- are re-pointed below. answer_trivia, moderate and circle_member_count stay as real RPCs.
-- Rule (docs/DECISIONS.md): new security definer functions go in private unless the app calls them.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ---- Move the helpers ------------------------------------------------------------------------
alter function public.active_plan(uuid) set schema private;
alter function public.can_add_care() set schema private;
alter function public.can_use_circles() set schema private;
alter function public.feature_enabled(text) set schema private;
alter function public.has_consent(text) set schema private;
alter function public.is_admin() set schema private;
alter function public.is_circle_member(uuid) set schema private;
alter function public.plan_allows(text, timestamptz) set schema private;
alter function public.trivia_tier_allowed(text) set schema private;

-- Policies run as the querying member, so she needs EXECUTE on the helpers; anon never does.
revoke all on all functions in schema private from public, anon;
grant execute on function
  private.active_plan(uuid),
  private.can_add_care(),
  private.can_use_circles(),
  private.feature_enabled(text),
  private.has_consent(text),
  private.is_admin(),
  private.is_circle_member(uuid),
  private.plan_allows(text, timestamptz),
  private.trivia_tier_allowed(text),
  private.is_hidden_for_me(uuid, text, uuid)
to authenticated;

-- ---- Re-point function bodies that call a moved helper by name -------------------------------
do $$
declare
  helpers text[] := array[
    'active_plan', 'can_add_care', 'can_use_circles', 'feature_enabled', 'has_consent',
    'is_admin', 'is_circle_member', 'plan_allows', 'trivia_tier_allowed'
  ];
  pattern text := 'public\.(' || array_to_string(helpers, '|') || ')\(';
  fn record;
  def text;
  remaining text;
begin
  for fn in
    select p.oid
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.prosrc ~ pattern
  loop
    def := regexp_replace(pg_get_functiondef(fn.oid), pattern, 'private.\1(', 'g');
    execute def;
  end loop;

  select string_agg(n.nspname || '.' || p.proname, ', ') into remaining
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosrc ~ pattern;
  if remaining is not null then
    raise exception 'still calling a helper through public: %', remaining;
  end if;
end;
$$;

-- ---- What stays callable in public ------------------------------------------------------------
-- Nothing in public is executable by anon or by default; members get only the three RPCs (and
-- the pure quiet-hours rule). Trigger functions need no grant: triggers do not check EXECUTE.
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.answer_trivia(uuid, integer),
  public.moderate(text, uuid, text, text, integer),
  public.circle_member_count(uuid),
  public.reminder_respects_quiet_hours(text)
to authenticated;

-- Functions created later start with no EXECUTE for anyone; grant it deliberately.
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public, anon, authenticated;
