// The development seed applies cleanly on top of the migrations and gives the screens their data.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createTestDb, supabaseDir } from './db';

describe('supabase/seed.sql', () => {
  it('loads on top of the migrations', async () => {
    const db = await createTestDb();
    try {
      await db.exec(readFileSync(join(supabaseDir, 'seed.sql'), 'utf8'));
      const count = async (sql: string) =>
        (await db.query<{ n: number }>(`select (${sql})::int as n`)).rows[0]?.n ?? -1;

      expect(await count('select count(*) from public.profiles')).toBe(4);
      expect(await count('select count(*) from public.routine_steps')).toBe(9);
      expect(await count("select count(*) from public.visits where status = 'scheduled'")).toBe(2);
      expect(await count('select count(*) from public.posts')).toBe(3);
      expect(await count('select count(*) from public.trivia_questions')).toBe(48);
      expect(await count('select count(*) from public.feature_flags where enabled')).toBe(0);
      expect(
        await count("select count(*) from public.routine_logs where log_date = '2026-12-22'"),
      ).toBe(3);
    } finally {
      await db.close();
    }
  });
});
