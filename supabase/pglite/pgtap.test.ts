// Runs every supabase/tests/*.test.sql (pgTAP) on PGlite with the pgTAP shim: the same files CI
// runs with `supabase test db` on real Supabase. A file passes when every line is "ok" and the
// planned count matches.
import { describe, expect, it } from 'vitest';
import { createTestDb, runSuite, testFiles } from './db';

const files = testFiles();

describe('pgTAP suites on PGlite', () => {
  it('finds the suites', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files)('%s', async (file) => {
    const db = await createTestDb({ withPgTap: true });
    try {
      const { plan, passed, failures } = await runSuite(db, file);
      expect(plan, 'the suite must call plan(n)').not.toBeNull();
      expect(failures, failures.join('\n')).toEqual([]);
      expect(passed).toBe(plan);
    } finally {
      await db.close();
    }
  });
});
