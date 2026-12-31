import type { PoiseClient } from '@poise/shared';
import { SurveyProblem, toSurveyProblem } from '../survey/api';

export type PlanKey = 'essential' | 'member' | 'pro';

/** A row of the plans table (prices null until Paula confirms them). */
export interface Plan {
  key: PlanKey;
  name: string;
  priceKesMonthly: number | null;
  /** Null means unlimited. */
  maxRoutineSteps: number | null;
  maxVisitsPerMonth: number | null;
  triviaTier: 'free' | 'member' | 'pro';
  circlesAccess: boolean;
  /** Care appointments (Pro). */
  careAccess: boolean;
  rank: number;
}

export interface Subscription {
  planKey: PlanKey;
  status: 'pending' | 'active' | 'cancelled' | 'expired';
  /** ISO timestamp. */
  currentPeriodEnd: string;
}

/** Consent kinds this screen writes directly (health uses the survey API, analytics the auth API). */
export type AccountConsentKind = 'push_reminders' | 'care';
export type ConsentKind = AccountConsentKind | 'health_answers' | 'analytics';

export const PUSH_CONSENT_VERSION = 'push-v1';
export const CARE_CONSENT_VERSION = 'care-v1';

export interface AccountApi {
  loadPlans(): Promise<Plan[]>;
  /** Her latest subscription row, or null when she never paid. */
  loadSubscription(): Promise<Subscription | null>;
  /** Her latest choice per consent kind (missing = never chose). */
  loadConsents(): Promise<Partial<Record<ConsentKind, boolean>>>;
  saveConsent(kind: AccountConsentKind, granted: boolean): Promise<void>;
  saveDisplayName(name: string): Promise<void>;
}

const PLAN_KEYS: PlanKey[] = ['essential', 'member', 'pro'];
const isPlanKey = (v: unknown): v is PlanKey => PLAN_KEYS.includes(v as PlanKey);

export function createSupabaseAccountApi(client: PoiseClient): AccountApi {
  async function run<R extends { error: unknown }>(fn: () => PromiseLike<R>): Promise<R> {
    let result: R;
    try {
      result = await fn();
    } catch (error) {
      throw toSurveyProblem(error);
    }
    if (result.error) throw toSurveyProblem(result.error);
    return result;
  }

  async function memberId(): Promise<string> {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new SurveyProblem('unknown');
    return id;
  }

  return {
    async loadPlans() {
      const { data } = await run(() => client.from('plans').select('*').order('rank'));
      return (data ?? [])
        .filter((row) => isPlanKey(row.key))
        .map((row) => ({
          key: row.key as PlanKey,
          name: row.name,
          priceKesMonthly: row.price_kes_monthly ?? null,
          maxRoutineSteps: row.max_routine_steps ?? null,
          maxVisitsPerMonth: row.max_visits_per_month ?? null,
          triviaTier: row.trivia_tier as Plan['triviaTier'],
          circlesAccess: row.circles_access === true,
          careAccess: row.care_access === true,
          rank: row.rank,
        }));
    },
    async loadSubscription() {
      const id = await memberId();
      const { data } = await run(() =>
        client
          .from('subscriptions')
          .select('plan_key, status, current_period_end')
          .eq('member_id', id)
          .order('current_period_end', { ascending: false })
          .limit(1)
          .maybeSingle(),
      );
      if (!data || !isPlanKey(data.plan_key)) return null;
      return {
        planKey: data.plan_key,
        status: data.status as Subscription['status'],
        currentPeriodEnd: data.current_period_end,
      };
    },
    async loadConsents() {
      const { data } = await run(() =>
        client
          .from('consents')
          .select('kind, granted')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false }),
      );
      const latest: Partial<Record<ConsentKind, boolean>> = {};
      for (const row of data ?? []) {
        const kind = row.kind as ConsentKind;
        if (!(kind in latest)) latest[kind] = row.granted;
      }
      return latest;
    },
    async saveConsent(kind, granted) {
      const wording_version = kind === 'care' ? CARE_CONSENT_VERSION : PUSH_CONSENT_VERSION;
      await run(() => client.from('consents').insert({ kind, granted, wording_version }));
    },
    async saveDisplayName(name) {
      const id = await memberId();
      await run(() =>
        client
          .from('profiles')
          .update({ display_name: name.trim().slice(0, 100) })
          .eq('id', id),
      );
    },
  };
}

/** Whether a subscription still gives her that plan today. */
export function currentPlan(sub: Subscription | null, now: Date): PlanKey {
  if (!sub) return 'essential';
  const live = sub.status === 'active' || sub.status === 'cancelled';
  return live && new Date(sub.currentPeriodEnd).getTime() > now.getTime()
    ? sub.planKey
    : 'essential';
}

export const loadPlans = (api: AccountApi): Promise<Plan[]> => api.loadPlans();
export const loadSubscription = (api: AccountApi): Promise<Subscription | null> =>
  api.loadSubscription();

const DAY_MS = 86_400_000;

/** Days used in the current monthly period (start = end minus one month). */
export function periodProgress(endIso: string, now: Date) {
  const end = new Date(endIso);
  const start = new Date(end);
  start.setMonth(start.getMonth() - 1);
  const total = Math.max(1, Math.round((end.getTime() - start.getTime()) / DAY_MS));
  const used = Math.min(total, Math.max(0, Math.ceil((now.getTime() - start.getTime()) / DAY_MS)));
  return { used, total, left: total - used };
}

/**
 * The seeded plans (migration 20261227000200 plus care_access), prices null until Paula confirms
 * them. Membership falls back to these while the table loads or if it cannot be read.
 */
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
