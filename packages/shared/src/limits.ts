// Free plan limits as the member app shows them (task 1.12). The server enforces the same
// limits in triggers (PD001, PD002 in 20261227000300_planner_core.sql); this module only
// lets the app say so before it writes, with the same words.

/** Essential allows 6 active routine steps (plans.max_routine_steps). */
export const ESSENTIAL_MAX_ROUTINE_STEPS = 6;
/** Essential allows 4 visits a month (plans.max_visits_per_month). */
export const ESSENTIAL_MAX_VISITS_PER_MONTH = 4;
/** A step name the app accepts: 1 to 60 characters after trimming. */
export const STEP_NAME_MAX = 60;

export const stepLimitMessage = (max: number) =>
  `Your plan allows ${max} routine steps. Upgrade for more.`;
export const visitLimitMessage = (max: number) =>
  `Your plan allows ${max} visits a month. Upgrade for more.`;

export type LimitCheck<T> =
  ({ ok: true } & T) | { ok: false; problem: 'empty' | 'too_long' | 'limit'; message: string };

/**
 * Checks a new routine step. `count` is how many active steps she has now; `max` is her
 * plan's limit (null means unlimited).
 */
export function validateNewStep(
  name: string,
  count: number,
  max: number | null,
): LimitCheck<{ name: string }> {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return { ok: false, problem: 'empty', message: 'Please give the step a name.' };
  }
  if (trimmed.length > STEP_NAME_MAX) {
    return {
      ok: false,
      problem: 'too_long',
      message: `Please keep it to ${STEP_NAME_MAX} characters.`,
    };
  }
  if (max !== null && count >= max) {
    return { ok: false, problem: 'limit', message: stepLimitMessage(max) };
  }
  return { ok: true, name: trimmed };
}

/** Checks one more visit in a month that already has `countThisMonth` (cancelled ones excluded). */
export function validateNewVisit(
  countThisMonth: number,
  max: number | null,
): LimitCheck<Record<never, never>> {
  if (max !== null && countThisMonth >= max) {
    return { ok: false, problem: 'limit', message: visitLimitMessage(max) };
  }
  return { ok: true };
}
