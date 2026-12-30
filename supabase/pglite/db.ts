import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = fileURLToPath(new URL('.', import.meta.url));
export const supabaseDir = join(here, '..');
const migrationsDir = join(supabaseDir, 'migrations');
export const testsDir = join(supabaseDir, 'tests');

/** Migration files in apply order. */
export function migrationFiles(): string[] {
  return readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => join(migrationsDir, f));
}

/**
 * A fresh in-memory Postgres with the Supabase shim and every migration applied, in order.
 * `withSeed` also loads supabase/seed.sql, as `supabase db reset` does in CI.
 */
export async function createTestDb({ withPgTap = false, withSeed = false } = {}): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(join(here, 'supabase-shim.sql'), 'utf8'));
  if (withPgTap) {
    await db.exec(readFileSync(join(here, 'pgtap-shim.sql'), 'utf8'));
  }
  for (const file of migrationFiles()) {
    await db.exec(readFileSync(file, 'utf8'));
  }
  if (withSeed) {
    await db.exec(readFileSync(join(supabaseDir, 'seed.sql'), 'utf8'));
  }
  if (withPgTap) {
    // Supabase keeps pgTAP in the extensions schema and has it on the search path.
    await db.exec('set search_path to public, extensions');
  }
  return db;
}

/** The pgTAP suites, in the order `supabase test db` runs them (alphabetical). */
export function testFiles(): string[] {
  return readdirSync(testsDir)
    .filter((f) => f.endsWith('.test.sql'))
    .sort();
}

/** Real pgTAP is installed with CREATE EXTENSION; on PGlite the shim already provides it. */
export function forPglite(sql: string): string {
  return sql.replace(/^\s*create extension[^;]*pgtap[^;]*;\s*$/gim, '-- (pgTAP shim loaded)');
}

/** The TAP lines ("ok", "not ok", "1..n") from the results of one suite. */
export function tapLines(results: Array<{ rows: Array<Record<string, unknown>> }>): string[] {
  const lines: string[] = [];
  for (const result of results) {
    for (const row of result.rows) {
      for (const value of Object.values(row)) {
        if (typeof value === 'string' && /^(ok|not ok|1\.\.)/.test(value)) lines.push(value);
      }
    }
  }
  return lines;
}

/** Runs one suite file on `db` and summarises it. */
export async function runSuite(
  db: PGlite,
  file: string,
): Promise<{ plan: number | null; passed: number; failures: string[] }> {
  const results = await db.exec(forPglite(readFileSync(join(testsDir, file), 'utf8')));
  const lines = tapLines(results);
  const planLine = lines.find((l) => l.startsWith('1..'));
  return {
    plan: planLine ? Number(planLine.slice(3)) : null,
    passed: lines.filter((l) => l.startsWith('ok')).length,
    failures: lines.filter((l) => l.startsWith('not ok')),
  };
}
