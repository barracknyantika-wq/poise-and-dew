// The CI condition on PGlite: one database with the dev seed loaded (as `supabase db reset` does),
// then every pgTAP file run in that same database. Alphabetical twice in a row, then reversed on a
// fresh database. Each file must pass and leave auth.users, profiles and nicknames at the seed
// baseline, so no file can depend on, or leak into, another file or the seed.
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, runSuite, testFiles } from './db';

type Baseline = { users: number; profiles: number; nicknames: number };

async function baseline(db: PGlite): Promise<Baseline> {
  const { rows } = await db.query<Baseline>(
    `select (select count(*) from auth.users)::int as users,
            (select count(*) from public.profiles)::int as profiles,
            (select count(*) from public.nicknames)::int as nicknames`,
  );
  return rows[0]!;
}

function runInOneDatabase(label: string, order: string[]) {
  describe(label, () => {
    let db: PGlite;
    let seed: Baseline;

    beforeAll(async () => {
      db = await createTestDb({ withPgTap: true, withSeed: true });
      seed = await baseline(db);
    });
    afterAll(async () => {
      await db.close();
    });

    it('starts from the seed', () => {
      expect(seed.users).toBeGreaterThan(0);
      expect(seed.nicknames).toBeGreaterThan(0);
    });

    it.each(order.map((file, i) => [i + 1, file] as const))('%i. %s', async (_n, file) => {
      const { plan, passed, failures } = await runSuite(db, file);
      expect(plan, `${file} must call plan(n)`).not.toBeNull();
      expect(failures, `${file}\n${failures.join('\n')}`).toEqual([]);
      expect(passed, `${file} ran ${passed} of ${plan}`).toBe(plan);
      expect(await baseline(db), `${file} left rows behind`).toEqual(seed);
    });
  });
}

const files = testFiles();
runInOneDatabase('CI order with the seed: alphabetical, twice', [...files, ...files]);
runInOneDatabase('CI order with the seed: reversed', [...files].reverse());
