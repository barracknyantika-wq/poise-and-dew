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

/** A fresh in-memory Postgres with the Supabase shim and every migration applied, in order. */
export async function createTestDb({ withPgTap = false } = {}): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(join(here, 'supabase-shim.sql'), 'utf8'));
  if (withPgTap) {
    await db.exec(readFileSync(join(here, 'pgtap-shim.sql'), 'utf8'));
  }
  for (const file of migrationFiles()) {
    await db.exec(readFileSync(file, 'utf8'));
  }
  if (withPgTap) {
    // Supabase keeps pgTAP in the extensions schema and has it on the search path.
    await db.exec('set search_path to public, extensions');
  }
  return db;
}
