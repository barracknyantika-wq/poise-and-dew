-- A tiny pgTAP-compatible subset for PGlite, so supabase/tests/*.test.sql run locally without
-- Docker. Real pgTAP runs the same files in CI (`supabase test db`) and is the source of truth.
-- Supported: plan, ok, is, isnt, throws_ok, lives_ok, finish. Tests must use only these.
-- Lives in the `extensions` schema, where Supabase installs pgTAP.

create schema if not exists extensions;
grant usage on schema extensions to public;

create function extensions._tap_next(pass boolean, description text) returns text
language plpgsql as $$
declare
  n int := coalesce(nullif(current_setting('tap.count', true), ''), '0')::int + 1;
begin
  perform set_config('tap.count', n::text, false);
  if not pass then
    perform set_config('tap.failed', (coalesce(nullif(current_setting('tap.failed', true), ''), '0')::int + 1)::text, false);
  end if;
  return (case when pass then 'ok ' else 'not ok ' end) || n || coalesce(' - ' || description, '');
end $$;

create function extensions.plan(planned int) returns text
language plpgsql as $$
begin
  perform set_config('tap.planned', planned::text, false);
  perform set_config('tap.count', '0', false);
  perform set_config('tap.failed', '0', false);
  return '1..' || planned;
end $$;

create function extensions.ok(pass boolean, description text default null) returns text
language sql as $$ select extensions._tap_next(coalesce(pass, false), description) $$;

create function extensions.is(have anyelement, want anyelement, description text default null) returns text
language plpgsql as $$
begin
  if have is not distinct from want then
    return extensions._tap_next(true, description);
  end if;
  return extensions._tap_next(false, coalesce(description, '') || ' (have ' || coalesce(have::text, 'NULL') || ', want ' || coalesce(want::text, 'NULL') || ')');
end $$;

create function extensions.isnt(have anyelement, want anyelement, description text default null) returns text
language sql as $$ select extensions._tap_next(have is distinct from want, description) $$;

create function extensions.throws_ok(query text, errcode text default null, errmsg text default null, description text default null) returns text
language plpgsql as $$
begin
  execute query;
  return extensions._tap_next(false, coalesce(description, query) || ' (no error raised)');
exception when others then
  if (errcode is null or sqlstate = errcode) and (errmsg is null or sqlerrm = errmsg) then
    return extensions._tap_next(true, description);
  end if;
  return extensions._tap_next(false, coalesce(description, query) || ' (got ' || sqlstate || ': ' || sqlerrm || ')');
end $$;

create function extensions.lives_ok(query text, description text default null) returns text
language plpgsql as $$
begin
  execute query;
  return extensions._tap_next(true, description);
exception when others then
  return extensions._tap_next(false, coalesce(description, query) || ' (died ' || sqlstate || ': ' || sqlerrm || ')');
end $$;

create function extensions.finish() returns setof text
language plpgsql as $$
declare
  planned int := nullif(current_setting('tap.planned', true), '')::int;
  ran int := coalesce(nullif(current_setting('tap.count', true), ''), '0')::int;
begin
  if planned is not null and planned <> ran then
    return next 'not ok - planned ' || planned || ' tests but ran ' || ran;
  end if;
  return;
end $$;

grant execute on all functions in schema extensions to public;
