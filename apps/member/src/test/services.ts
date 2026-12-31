import type { ServicesResult } from '../app/services';
import { DEMO_MEMBER, createFakeAuthApi, type FakeAuthApi, type FakeMember } from '../auth/fakeApi';
import { memoryStore, type KeyValueStore } from '../auth/storage';
import type { LoungeAccess } from '../lounge/api';
import { createFakeLoungeApi, type FakeLoungeApi } from '../lounge/fakeApi';
import type { SurveyAnswers } from '../survey/api';
import { DEMO_ANSWERS, createFakeSurveyApi, type FakeSurveyApi } from '../survey/fakeApi';

export interface TestServices {
  services: ServicesResult;
  api: FakeAuthApi;
  lounge: FakeLoungeApi;
  survey: FakeSurveyApi;
  store: KeyValueStore;
}

/** Fake services for tests. signedInAs stores a session for that member (as after a restart). */
export function testServices({
  members = [DEMO_MEMBER],
  signedInAs,
  googleSignIn = 'pending',
  loungeAccess,
  surveyAnswers = DEMO_ANSWERS,
}: {
  members?: FakeMember[];
  signedInAs?: FakeMember;
  googleSignIn?: 'enabled' | 'pending';
  /** Her Lounge gates (default: Essential, flags on). */
  loungeAccess?: LoungeAccess;
  /** Her saved survey answers (default: Amara's). */
  surveyAnswers?: SurveyAnswers;
} = {}): TestServices {
  const store = memoryStore(signedInAs ? { 'pnd.fake.session': signedInAs.id } : {});
  // Copies, so one test cannot change another's members.
  const api = createFakeAuthApi({ store, members: members.map((m) => ({ ...m })) });
  const lounge = createFakeLoungeApi(loungeAccess);
  const survey = createFakeSurveyApi(surveyAnswers);
  return {
    services: { ok: true, services: { api, lounge, survey, store, googleSignIn } },
    api,
    lounge,
    survey,
    store,
  };
}

export const signedIn = () => testServices({ signedInAs: DEMO_MEMBER }).services;
