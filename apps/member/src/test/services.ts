import type { ServicesResult } from '../app/services';
import { DEMO_MEMBER, createFakeAuthApi, type FakeAuthApi, type FakeMember } from '../auth/fakeApi';
import { memoryStore, type KeyValueStore } from '../auth/storage';

export interface TestServices {
  services: ServicesResult;
  api: FakeAuthApi;
  store: KeyValueStore;
}

/** Fake services for tests. signedInAs stores a session for that member (as after a restart). */
export function testServices({
  members = [DEMO_MEMBER],
  signedInAs,
  googleSignIn = 'pending',
}: {
  members?: FakeMember[];
  signedInAs?: FakeMember;
  googleSignIn?: 'enabled' | 'pending';
} = {}): TestServices {
  const store = memoryStore(signedInAs ? { 'pnd.fake.session': signedInAs.id } : {});
  // Copies, so one test cannot change another's members.
  const api = createFakeAuthApi({ store, members: members.map((m) => ({ ...m })) });
  return { services: { ok: true, services: { api, store, googleSignIn } }, api, store };
}

export const signedIn = () => testServices({ signedInAs: DEMO_MEMBER }).services;
