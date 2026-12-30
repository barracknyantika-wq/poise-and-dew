-- Task 1.6: what the app needs to gate the Community Lounge and Care, from the same helpers
-- that RLS uses. Answers only about the caller: there is no argument, so it can never be asked
-- about another member. Signed-in members only (database function exposure rule, task 1.4b).
create or replace function public.my_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'plan', private.active_plan(me),
    'circles_flag', private.feature_enabled('circles'),
    'care_flag', private.feature_enabled('care'),
    'can_use_circles', private.can_use_circles(),
    'can_add_care', private.can_add_care(),
    'rules_accepted', private.has_consent('community_rules'),
    'care_consent', private.has_consent('care'),
    'nickname', (select n.nickname from public.nicknames n where n.member_id = me)
  );
end;
$$;

revoke all on function public.my_access() from public, anon;
grant execute on function public.my_access() to authenticated;

comment on function public.my_access() is
  'The caller''s plan, Lounge and Care flags and gates, consents and nickname (task 1.6).';
