-- Guard rails over the whole schema, so a new table cannot ship without RLS or with open grants.
begin;
create extension if not exists pgtap with schema extensions;

select plan(5);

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
  29,
  'the schema has the 29 planned tables (update this when a migration adds one)'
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
   from unnest(array['subscriptions', 'payments', 'reminders', 'moderation_actions', 'trivia_unlocks']) as t
   where has_table_privilege('authenticated', ('public.' || t)::regclass, 'INSERT')
      or has_table_privilege('authenticated', ('public.' || t)::regclass, 'UPDATE')
      or has_table_privilege('authenticated', ('public.' || t)::regclass, 'DELETE')),
  null,
  'signed-in roles cannot write payments, subscriptions, reminders, the moderation log or trivia progress'
);

select * from finish();
rollback;
