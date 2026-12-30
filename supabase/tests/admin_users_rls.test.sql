-- RLS for public.admin_users. Source of truth: runs in CI with `supabase test db`.
-- supabase/pglite/admin_users.test.ts mirrors these cases as a fast local check.
begin;
create extension if not exists pgtap with schema extensions;

select plan(8);

-- Fixtures (run as the postgres superuser, before switching role)
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'admin_users_rls.admin@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'admin_users_rls.member@example.test');
insert into public.admin_users (user_id, role) values
  ('11111111-1111-1111-1111-111111111111', 'owner');

select is(
  (select relrowsecurity from pg_class where oid = 'public.admin_users'::regclass),
  true,
  'RLS is enabled on admin_users'
);

-- Anonymous visitor
set local role anon;
select throws_ok(
  'select * from public.admin_users',
  '42501',
  null,
  'anon cannot read admin_users'
);

-- Signed-in member who is not an admin
reset role;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.admin_users), 0, 'a member sees no admin rows');
select is(private.is_admin(), false, 'is_admin() is false for a member');
select throws_ok(
  $$insert into public.admin_users (user_id, role) values ('22222222-2222-2222-2222-222222222222', 'owner')$$,
  '42501',
  null,
  'a member cannot make herself an admin'
);
select throws_ok(
  $$delete from public.admin_users$$,
  '42501',
  null,
  'a member cannot delete admin rows'
);

-- Signed-in admin
reset role;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is(private.is_admin(), true, 'is_admin() is true for an admin');
select is((select count(*)::int from public.admin_users), 1, 'an admin sees the admin rows');

select * from finish();
rollback;
