-- Guard rails over the whole schema, so a new table cannot ship without RLS or with open grants.
begin;
create extension if not exists pgtap with schema extensions;

select plan(6);

select is(
  (select string_agg(c.relname, ', ' order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null,
  'RLS is enabled on every table in public'
);

select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'),
  32,
  'the schema has the 32 planned tables (update this when a migration adds one)'
);

select is(
  (select string_agg(c.relname, ', ' order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and has_table_privilege('anon', c.oid, 'SELECT')),
  'feature_flags, plans',
  'anonymous visitors can read only feature_flags and plans'
);

select is(
  (select string_agg(c.relname, ', ' order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and (has_table_privilege('anon', c.oid, 'INSERT') or has_table_privilege('anon', c.oid, 'UPDATE')
          or has_table_privilege('anon', c.oid, 'DELETE'))),
  null,
  'anonymous visitors can write nothing'
);

-- Tables members must never write directly (server or admin functions only).
select is(
  (select string_agg(t, ', ' order by t)
   from unnest(array['subscriptions', 'payments', 'reminders', 'moderation_actions', 'trivia_unlocks', 'account_deletions', 'avatar_changes']) as t
   where has_table_privilege('authenticated', ('public.' || t)::regclass, 'INSERT')
      or has_table_privilege('authenticated', ('public.' || t)::regclass, 'UPDATE')
      or has_table_privilege('authenticated', ('public.' || t)::regclass, 'DELETE')),
  null,
  'signed-in roles cannot write payments, subscriptions, reminders, the moderation log, trivia progress, the deletion log or the photo changes log'
);

-- Helpers that would leak information if called over the API live outside public.
select is(
  (select string_agg(p.proname, ', ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname in ('is_hidden_for_me', 'contains_blocked_term')),
  null,
  'is_hidden_for_me and contains_blocked_term are not in the API schema'
);

select * from finish();
rollback;
