import { SurveyProblem } from '../survey/api';
import {
  SEEDED_PLANS,
  type AccountApi,
  type AccountConsentKind,
  type ConsentKind,
  type Plan,
  type Subscription,
} from './api';

export { SEEDED_PLANS };

/** Amara's Member plan, as in the design (renews 22 January). */
export const DEMO_SUBSCRIPTION: Subscription = {
  planKey: 'member',
  status: 'active',
  currentPeriodEnd: '2027-01-22T09:00:00+03:00',
};

export interface FakeAccountApi extends AccountApi {
  plans: Plan[];
  subscription: Subscription | null;
  /** Every consent row written, in order. */
  written: { kind: AccountConsentKind; granted: boolean }[];
  consents: Partial<Record<ConsentKind, boolean>>;
  displayName: string | null;
  setOffline(offline: boolean): void;
}

export function createFakeAccountApi({
  plans = SEEDED_PLANS,
  subscription = DEMO_SUBSCRIPTION,
  consents = {},
}: {
  plans?: Plan[];
  subscription?: Subscription | null;
  consents?: Partial<Record<ConsentKind, boolean>>;
} = {}): FakeAccountApi {
  let offline = false;
  const online = () => {
    if (offline) throw new SurveyProblem('offline');
  };
  const api: FakeAccountApi = {
    plans: plans.map((p) => ({ ...p })),
    subscription,
    written: [],
    consents: { ...consents },
    displayName: null,
    setOffline(value) {
      offline = value;
    },
    async loadPlans() {
      online();
      return api.plans.map((p) => ({ ...p }));
    },
    async loadSubscription() {
      online();
      return api.subscription;
    },
    async loadConsents() {
      online();
      return { ...api.consents };
    },
    async saveConsent(kind, granted) {
      online();
      api.written.push({ kind, granted });
      api.consents[kind] = granted;
    },
    async saveDisplayName(name) {
      online();
      api.displayName = name.trim();
    },
  };
  return api;
}
