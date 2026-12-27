// Runs every supabase/tests/*.test.sql (pgTAP) on PGlite with the pgTAP shim: the same files CI
// runs with `supabase test db` on real Supabase. A file passes when every line is "ok" and the
// planned count matches.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createTestDb, testsDir } from './db';

const files = readdirSync(testsDir)
  .filter((f) => f.endsWith('.test.sql'))
  .sort();

/** Real pgTAP is installed with CREATE EXTENSION; on PGlite the shim already provides it. */
function forPglite(sql: string): string {
  return sql.replace(/^\s*create extension[^;]*pgtap[^;]*;\s*$/gim, '-- (pgTAP shim loaded)');
}

function tapLines(results: Array<{ rows: Array<Record<string, unknown>> }>): string[] {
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

describe('pgTAP suites on PGlite', () => {
  it('finds the suites', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('%s', async (file) => {
    const db = await createTestDb({ withPgTap: true });
    try {
      const results = await db.exec(forPglite(readFileSync(join(testsDir, file), 'utf8')));
      const lines = tapLines(results);
      const planLine = lines.find((l) => l.startsWith('1..'));
      const failures = lines.filter((l) => l.startsWith('not ok'));
      const passed = lines.filter((l) => l.startsWith('ok')).length;

      expect(planLine, 'the suite must call plan(n)').toBeDefined();
      expect(failures, failures.join('\n')).toEqual([]);
      expect(passed).toBe(Number(planLine!.slice(3)));
    } finally {
      await db.close();
    }
  });
});
