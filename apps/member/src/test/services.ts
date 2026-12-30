import type { ServicesResult } from '../app/services';
import { DEMO_MEMBER, createFakeAuthApi, type FakeAuthApi, type FakeMember } from '../auth/fakeApi';
import { memoryStore, type KeyValueStore } from '../auth/storage';
import type { LoungeAccess } from '../lounge/api';
import { createFakeLoungeApi, type FakeLoungeApi } from '../lounge/fakeApi';

export interface TestServices {
  services: ServicesResult;
  api: FakeAuthApi;
  lounge: FakeLoungeApi;
  store: KeyValueStore;
}

/** Fake services for tests. signedInAs stores a session for that member (as after a restart). */
export function testServices({
  members = [DEMO_MEMBER],
  signedInAs,
  googleSignIn = 'pending',
  loungeAccess,
}: {
  members?: FakeMember[];
  signedInAs?: FakeMember;
  googleSignIn?: 'enabled' | 'pending';
  /** Her Lounge gates (default: Essential, flags on). */
  loungeAccess?: LoungeAccess;
} = {}): TestServices {
  const store = memoryStore(signedInAs ? { 'pnd.fake.session': signedInAs.id } : {});
  // Copies, so one test cannot change another's members.
  const api = createFakeAuthApi({ store, members: members.map((m) => ({ ...m })) });
  const lounge = createFakeLoungeApi(loungeAccess);
  return {
    services: { ok: true, services: { api, lounge, store, googleSignIn } },
    api,
    lounge,
    store,
  };
}

export const signedIn = () => testServices({ signedInAs: DEMO_MEMBER }).services;
