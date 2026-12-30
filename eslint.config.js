import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'prototype/**',
      '**/dist/**',
      '**/dist-capture/**',
      '**/coverage/**',
      'apps/member/android/**',
      // Deno entry points (npm: imports, Deno globals); their handlers are linted and tested.
      'supabase/functions/*/index.ts',
      'packages/shared/src/db.types.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
    },
  },
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['apps/**/*.{ts,tsx}', 'packages/ui/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    // A library exports constants beside components on purpose; Fast Refresh hints are for app files.
    files: ['packages/ui/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // Components ported as-is from the prototype in Phase 0. They are rewritten against the
    // design in tasks 1.1 and 3.3 to 3.6; until then this React Compiler advisory stays visible
    // as a warning instead of failing the build. New code gets the full rule.
    files: [
      'apps/member/src/legacy/components/CalendarWorkspace.tsx',
      'apps/member/src/legacy/components/RemindersView.tsx',
      'apps/member/src/legacy/components/RoutinesVanityView.tsx',
      'apps/member/src/legacy/components/SubscriberWelcomeIntake.tsx',
    ],
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
);
