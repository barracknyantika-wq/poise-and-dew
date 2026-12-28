import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';
import type { Database } from './db.types';

export type PoiseClient = SupabaseClient<Database>;

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

/** A missing or wrong public variable. The message names the variable, never its value. */
export class SupabaseConfigError extends Error {
  readonly variable: string;
  constructor(variable: string, problem: string) {
    super(`${variable} ${problem}. Set it in apps/member/.env.local (see docs/SUPABASE_SETUP.md).`);
    this.name = 'SupabaseConfigError';
    this.variable = variable;
  }
}

/** True when a key is a server secret that must never reach an app bundle. Checked in memory only. */
function isServerSecret(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(atob(parts[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as {
      role?: unknown;
    };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

/** Reads and checks VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. */
export function readSupabaseConfig(env: Record<string, string | undefined>): SupabaseConfig {
  const url = env.VITE_SUPABASE_URL?.trim();
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim();

  if (!url) throw new SupabaseConfigError('VITE_SUPABASE_URL', 'is missing');
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new SupabaseConfigError('VITE_SUPABASE_URL', 'is not a valid URL');
  }
  const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !local) {
    throw new SupabaseConfigError('VITE_SUPABASE_URL', 'must use https');
  }

  if (!anonKey) throw new SupabaseConfigError('VITE_SUPABASE_ANON_KEY', 'is missing');
  if (isServerSecret(anonKey)) {
    throw new SupabaseConfigError(
      'VITE_SUPABASE_ANON_KEY',
      'holds a server secret key. Use the anon (publishable) key; the service role key must never be in the app',
    );
  }
  return { url: parsed.origin, anonKey };
}

export interface PoiseClientOptions {
  /** Where the session is kept: Capacitor Preferences on Android, localStorage on web. */
  storage?: SupportedStorage;
  /** Read auth codes from the URL (web OAuth callback only). */
  detectSessionInUrl?: boolean;
}

/** The typed Supabase client. Create it once per app. */
export function createPoiseClient(
  config: SupabaseConfig,
  options: PoiseClientOptions = {},
): PoiseClient {
  return createClient<Database>(config.url, config.anonKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: options.detectSessionInUrl ?? false,
      storage: options.storage,
    },
  });
}
