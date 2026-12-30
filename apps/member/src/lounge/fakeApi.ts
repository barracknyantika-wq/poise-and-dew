import { nicknameProblem } from '@poise/shared';
import { LoungeProblem, type LoungeAccess, type LoungeApi } from './api';

export interface FakeLoungeApi extends LoungeApi {
  access: LoungeAccess;
  setOffline(offline: boolean): void;
  /** Nicknames other members already use. */
  takenNicknames: Set<string>;
}

/** The gates as they open: Essential with the circles and care flags on. */
export const ESSENTIAL_ACCESS: LoungeAccess = {
  plan: 'essential',
  circlesFlag: true,
  careFlag: true,
  canUseCircles: false,
  canAddCare: false,
  rulesAccepted: false,
  careConsent: false,
  nickname: null,
};

/** Named states for tests and the screenshot build (?lounge=...). */
export const LOUNGE_PRESETS: Record<string, LoungeAccess> = {
  off: { ...ESSENTIAL_ACCESS, circlesFlag: false, careFlag: false },
  essential: ESSENTIAL_ACCESS,
  join: { ...ESSENTIAL_ACCESS, plan: 'member', canUseCircles: true },
  member: {
    ...ESSENTIAL_ACCESS,
    plan: 'member',
    canUseCircles: true,
    rulesAccepted: true,
    nickname: 'PetalGlow7',
  },
  consent: {
    ...ESSENTIAL_ACCESS,
    plan: 'pro',
    canUseCircles: true,
    rulesAccepted: true,
    nickname: 'PetalGlow7',
  },
  pro: {
    ...ESSENTIAL_ACCESS,
    plan: 'pro',
    canUseCircles: true,
    canAddCare: true,
    rulesAccepted: true,
    careConsent: true,
    nickname: 'PetalGlow7',
  },
};

/** In-memory LoungeApi. Mirrors the server: plan and flag gates, nickname rules. */
export function createFakeLoungeApi(start: LoungeAccess = ESSENTIAL_ACCESS): FakeLoungeApi {
  let offline = false;
  const api: FakeLoungeApi = {
    access: { ...start },
    takenNicknames: new Set(['dewyrose42']),
    setOffline(value) {
      offline = value;
    },
    async loadAccess() {
      if (offline) throw new LoungeProblem('offline');
      return { ...api.access };
    },
    async joinLounge(nickname) {
      if (offline) throw new LoungeProblem('offline');
      if (!api.access.canUseCircles) throw new LoungeProblem('not_allowed');
      if (nicknameProblem(nickname)) throw new LoungeProblem('nickname_invalid');
      if (api.takenNicknames.has(nickname.trim().toLowerCase())) {
        throw new LoungeProblem('nickname_taken');
      }
      api.access = { ...api.access, nickname: nickname.trim(), rulesAccepted: true };
    },
    async grantCareConsent() {
      if (offline) throw new LoungeProblem('offline');
      const careOpen = api.access.careFlag && api.access.plan === 'pro';
      api.access = { ...api.access, careConsent: true, canAddCare: careOpen };
    },
  };
  return api;
}
