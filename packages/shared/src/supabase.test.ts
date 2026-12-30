import { describe, expect, it } from 'vitest';
import { REPORTS_EMAIL_PLACEHOLDER, readAppConfig } from './config';
import { SupabaseConfigError, createPoiseClient, readSupabaseConfig } from './supabase';

// Obviously fake values: these tests never use real keys.
const URL_OK = 'https://example-project.supabase.co';
const fakeJwt = (role: string) =>
  ['eyJhbGciOiJIUzI1NiJ9', btoa(JSON.stringify({ role })).replace(/=+$/, ''), 'signature'].join(
    '.',
  );

describe('readSupabaseConfig', () => {
  it('accepts a valid URL and anon key', () => {
    const config = readSupabaseConfig({
      VITE_SUPABASE_URL: `${URL_OK}/`,
      VITE_SUPABASE_ANON_KEY: fakeJwt('anon'),
    });
    expect(config.url).toBe(URL_OK);
  });

  it.each([
    [{}, 'VITE_SUPABASE_URL'],
    [{ VITE_SUPABASE_URL: '  ' }, 'VITE_SUPABASE_URL'],
    [{ VITE_SUPABASE_URL: 'not a url', VITE_SUPABASE_ANON_KEY: 'x' }, 'VITE_SUPABASE_URL'],
    [{ VITE_SUPABASE_URL: 'http://example.com', VITE_SUPABASE_ANON_KEY: 'x' }, 'VITE_SUPABASE_URL'],
    [{ VITE_SUPABASE_URL: URL_OK }, 'VITE_SUPABASE_ANON_KEY'],
  ])('names the missing or wrong variable (%#)', (env, variable) => {
    expect(() => readSupabaseConfig(env)).toThrow(SupabaseConfigError);
    try {
      readSupabaseConfig(env);
    } catch (error) {
      expect((error as SupabaseConfigError).variable).toBe(variable);
      expect((error as Error).message).toContain(variable);
      expect((error as Error).message).toContain('docs/SUPABASE_SETUP.md');
    }
  });

  it('allows http only for a local Supabase', () => {
    expect(
      readSupabaseConfig({
        VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
        VITE_SUPABASE_ANON_KEY: 'x',
      }).url,
    ).toBe('http://127.0.0.1:54321');
  });

  it.each([fakeJwt('service_role'), 'sb_secret_fakefakefake'])(
    'refuses a server secret in the app and never repeats the value',
    (secret) => {
      try {
        readSupabaseConfig({ VITE_SUPABASE_URL: URL_OK, VITE_SUPABASE_ANON_KEY: secret });
        expect.unreachable('should have thrown');
      } catch (error) {
        expect((error as Error).message).toContain('server secret');
        expect((error as Error).message).not.toContain(secret);
      }
    },
  );

  it('creates a typed client without network access', () => {
    const client = createPoiseClient({ url: URL_OK, anonKey: fakeJwt('anon') });
    expect(typeof client.from).toBe('function');
    expect(typeof client.auth.signInWithPassword).toBe('function');
  });
});

describe('readAppConfig', () => {
  it('uses the reports placeholder until an address is configured', () => {
    expect(readAppConfig({})).toEqual({
      reportsEmail: REPORTS_EMAIL_PLACEHOLDER,
      reportsEmailIsPlaceholder: true,
      googleSignIn: 'pending',
    });
    expect(
      readAppConfig({ VITE_REPORTS_EMAIL: 'care@poiseanddew.example' }).reportsEmailIsPlaceholder,
    ).toBe(false);
  });

  it('keeps Google sign in pending unless explicitly enabled', () => {
    expect(readAppConfig({ VITE_GOOGLE_SIGN_IN: 'yes' }).googleSignIn).toBe('pending');
    expect(readAppConfig({ VITE_GOOGLE_SIGN_IN: 'enabled' }).googleSignIn).toBe('enabled');
  });
});

describe('Database types with supabase-js', () => {
  it('types tables, columns and functions (checked by tsc)', () => {
    const client = createPoiseClient({ url: URL_OK, anonKey: fakeJwt('anon') });
    // Compile-time checks only; nothing is sent.
    const visits = client.from('visits').select('service, starts_at');
    const allowed = client.rpc('circle_member_count', {
      circle: '00000000-0000-0000-0000-000000000001',
    });
    type VisitRow = NonNullable<Awaited<typeof visits>['data']>[number];
    const service: VisitRow['service'] = 'Hydrafacial';
    // @ts-expect-error a column that was not selected does not exist on the row
    const missing: VisitRow['notes'] = null;
    // @ts-expect-error a function argument that does not exist
    client.rpc('circle_member_count', { wrong: 1 });
    // @ts-expect-error helpers in the private schema are not callable over the API
    client.rpc('plan_allows', { kind: 'visit' });
    expect(visits).toBeDefined();
    expect(allowed).toBeDefined();
    expect([service, missing]).toHaveLength(2);
  });
});
