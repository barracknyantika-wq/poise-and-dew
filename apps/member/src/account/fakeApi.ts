import { SurveyProblem } from '../survey/api';
import type { AccountApi, AccountConsentKind, ConsentKind, Plan, Subscription } from './api';

/** The seeded plans (prices null until Paula confirms them). */
export const SEEDED_PLANS: Plan[] = [
  {
    key: 'essential',
    name: 'Essential',
    priceKesMonthly: null,
    maxRoutineSteps: 6,
    maxVisitsPerMonth: 4,
    triviaTier: 'free',
    circlesAccess: false,
    careAccess: false,
    rank: 0,
  },
  {
    key: 'member',
    name: 'Member',
    priceKesMonthly: null,
    maxRoutineSteps: null,
    maxVisitsPerMonth: null,
    triviaTier: 'member',
    circlesAccess: true,
    careAccess: false,
    rank: 1,
  },
  {
    key: 'pro',
    name: 'Pro',
    priceKesMonthly: null,
    maxRoutineSteps: null,
    maxVisitsPerMonth: null,
    triviaTier: 'pro',
    circlesAccess: true,
    careAccess: true,
    rank: 2,
  },
];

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
