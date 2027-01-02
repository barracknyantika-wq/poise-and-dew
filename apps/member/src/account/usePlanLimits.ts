import { ESSENTIAL_MAX_ROUTINE_STEPS, ESSENTIAL_MAX_VISITS_PER_MONTH } from '@poise/shared';
import { currentPlan, loadPlans, loadSubscription } from './api';
import { useLoad } from './AccountProvider';

export interface PlanLimits {
  /** Null means unlimited. */
  maxRoutineSteps: number | null;
  maxVisitsPerMonth: number | null;
}

const ESSENTIAL: PlanLimits = {
  maxRoutineSteps: ESSENTIAL_MAX_ROUTINE_STEPS,
  maxVisitsPerMonth: ESSENTIAL_MAX_VISITS_PER_MONTH,
};

/**
 * Her plan's limits, from the plans table and her subscription. Until both load (or if either
 * fails) the app assumes Essential: the stricter answer, and the server decides in the end.
 */
export function usePlanLimits(now: Date): PlanLimits {
  const plans = useLoad(loadPlans);
  const sub = useLoad(loadSubscription);
  if (plans.status !== 'ready' || sub.status !== 'ready') return ESSENTIAL;
  const key = currentPlan(sub.value, now);
  const plan = plans.value.find((p) => p.key === key);
  return plan
    ? { maxRoutineSteps: plan.maxRoutineSteps, maxVisitsPerMonth: plan.maxVisitsPerMonth }
    : ESSENTIAL;
}
