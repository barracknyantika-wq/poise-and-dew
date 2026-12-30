import { Capacitor } from '@capacitor/core';
import {
  SupabaseConfigError,
  createPoiseClient,
  readAppConfig,
  readSupabaseConfig,
} from '@poise/shared';
import { createSupabaseAuthApi, type AuthApi } from '../auth/api';
import { deviceStore, memoryStore, type KeyValueStore } from '../auth/storage';
import { createSupabaseLoungeApi, type LoungeApi } from '../lounge/api';
import { captureLoungePreset, captureSignedOut } from './devParams';

export interface Services {
  api: AuthApi;
  lounge: LoungeApi;
  store: KeyValueStore;
  googleSignIn: 'enabled' | 'pending';
}

export type ServicesResult =
  { ok: true; services: Services } | { ok: false; missingVariable: string };

/**
 * Real Supabase in dev and release builds. The screenshot build (VITE_CAPTURE) uses the fake API,
 * loaded with a dynamic import so it never ships in a release bundle.
 */
export async function loadServices(): Promise<ServicesResult> {
  const config = readAppConfig(import.meta.env);
  if (import.meta.env.VITE_CAPTURE === 'true') {
    const { createFakeAuthApi, DEMO_MEMBER } = await import('../auth/fakeApi');
    const { createFakeLoungeApi, LOUNGE_PRESETS } = await import('../lounge/fakeApi');
    const preset = LOUNGE_PRESETS[captureLoungePreset() ?? 'essential'] ?? LOUNGE_PRESETS.essential;
    const store = memoryStore(captureSignedOut() ? {} : { 'pnd.fake.session': DEMO_MEMBER.id });
    return {
      ok: true,
      services: {
        api: createFakeAuthApi({ store, members: [DEMO_MEMBER] }),
        lounge: createFakeLoungeApi(preset),
        store,
        googleSignIn: 'pending',
      },
    };
  }
  try {
    const store = deviceStore();
    const client = createPoiseClient(readSupabaseConfig(import.meta.env), {
      storage: store,
      detectSessionInUrl: !Capacitor.isNativePlatform(),
    });
    return {
      ok: true,
      services: {
        api: createSupabaseAuthApi(client),
        lounge: createSupabaseLoungeApi(client),
        store,
        googleSignIn: config.googleSignIn,
      },
    };
  } catch (error) {
    if (error instanceof SupabaseConfigError) return { ok: false, missingVariable: error.variable };
    throw error;
  }
}
