// Fails when packages/shared/src/db.types.ts no longer matches the migrations.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateDbTypes, typesPath } from '../../scripts/gen-db-types.mjs';

describe('packages/shared/src/db.types.ts', () => {
  it('is up to date with supabase/migrations (run npm run db:types:local)', async () => {
    const expected = await generateDbTypes();
    expect(readFileSync(typesPath, 'utf8')).toBe(expected);
  });
});
