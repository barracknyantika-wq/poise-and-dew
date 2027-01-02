import { fixedNow } from '../app/devParams';
import type { ServicesResult } from '../app/services';
import { DEMO_MEMBER, createFakeAuthApi, type FakeAuthApi, type FakeMember } from '../auth/fakeApi';
import { memoryStore, type KeyValueStore } from '../auth/storage';
import type { LoungeAccess } from '../lounge/api';
import { createFakeLoungeApi, type FakeLoungeApi } from '../lounge/fakeApi';
import type { SurveyAnswers } from '../survey/api';
import { DEMO_ANSWERS, createFakeSurveyApi, type FakeSurveyApi } from '../survey/fakeApi';
import { createFakeAccountApi, type FakeAccountApi } from '../account/fakeApi';
import type { ConsentKind, Subscription } from '../account/api';
import { createFakeAvatarApi, type AvatarPreset, type FakeAvatarApi } from '../avatar/fakeApi';
import { createFakePlannerApi, type FakePlannerApi, type PlannerPreset } from '../planner/fakeApi';

export interface TestServices {
  services: ServicesResult;
  api: FakeAuthApi;
  lounge: FakeLoungeApi;
  survey: FakeSurveyApi;
  account: FakeAccountApi;
  avatar: FakeAvatarApi;
  planner: FakePlannerApi;
  store: KeyValueStore;
}

/** Fake services for tests. signedInAs stores a session for that member (as after a restart). */
export function testServices({
  members = [DEMO_MEMBER],
  signedInAs,
  googleSignIn = 'pending',
  loungeAccess,
  surveyAnswers = DEMO_ANSWERS,
  subscription,
  consents,
  avatar: avatarPreset = 'none',
  // A member who has a photo agreed to the rules to upload it.
  photoRules = avatarPreset === 'active' || avatarPreset === 'hidden',
  photoPublic = photoRules,
  photoInLounge = true,
  recentPhotoChanges = [],
  now = fixedNow() ?? new Date(),
  planner: plannerPreset = 'ready',
  maxSteps = null,
  maxVisitsPerMonth = null,
}: {
  members?: FakeMember[];
  signedInAs?: FakeMember;
  googleSignIn?: 'enabled' | 'pending';
  /** Her Lounge gates (default: Essential, flags on). */
  loungeAccess?: LoungeAccess;
  /** Her saved survey answers (default: Amara's). */
  surveyAnswers?: SurveyAnswers;
  /** Her subscription (default: Amara's Member plan); null = never paid. */
  subscription?: Subscription | null;
  consents?: Partial<Record<ConsentKind, boolean>>;
  /** Her profile photo (default: none). */
  avatar?: AvatarPreset;
  /** She already accepted the picture rules. */
  photoRules?: boolean;
  /** She agreed that Lounge members may see it (false with photoRules: a task 1.11 member). */
  photoPublic?: boolean;
  photoInLounge?: boolean;
  recentPhotoChanges?: string[];
  /** The planner's "now" (default: the real clock, like the app). */
  now?: Date;
  planner?: PlannerPreset;
  maxSteps?: number | null;
  maxVisitsPerMonth?: number | null;
} = {}): TestServices {
  const store = memoryStore(signedInAs ? { 'pnd.fake.session': signedInAs.id } : {});
  // Copies, so one test cannot change another's members.
  const api = createFakeAuthApi({ store, members: members.map((m) => ({ ...m })) });
  const lounge = createFakeLoungeApi(loungeAccess);
  const survey = createFakeSurveyApi(surveyAnswers);
  const account = createFakeAccountApi({
    ...(subscription !== undefined ? { subscription } : {}),
    consents,
  });
  const avatar = createFakeAvatarApi({
    preset: avatarPreset,
    rules: photoRules,
    publicConsent: photoPublic,
    showInLounge: photoInLounge,
    recentChanges: recentPhotoChanges,
  });
  const planner = createFakePlannerApi({ now, preset: plannerPreset, maxSteps, maxVisitsPerMonth });
  return {
    services: {
      ok: true,
      services: { api, lounge, survey, account, avatar, planner, store, googleSignIn },
    },
    api,
    lounge,
    survey,
    account,
    avatar,
    planner,
    store,
  };
}

export const signedIn = () => testServices({ signedInAs: DEMO_MEMBER }).services;
