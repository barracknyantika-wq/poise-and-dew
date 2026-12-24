import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'shared',
          root: 'packages/shared',
          environment: 'node',
          include: ['src/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'db',
          root: 'supabase/pglite',
          environment: 'node',
          include: ['**/*.test.ts'],
          testTimeout: 60_000,
        },
      },
      'packages/ui',
      'apps/admin',
      'apps/member',
    ],
  },
});
