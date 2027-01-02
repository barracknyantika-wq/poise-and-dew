// What went wrong with a planner read or write, in words the app can show (task 1.13).
// Plan limits keep the server's own wording (PD001, PD002 in the planner_core migration).

export type PlannerProblemKind = 'limit' | 'offline' | 'failed';

export const PLANNER_MESSAGES = {
  offline: 'You are offline. We will save this when you are back online.',
  failed: 'Something went wrong. Please try again.',
  load: 'We could not load this. Check your connection and try again.',
} as const;

export class PlannerProblem extends Error {
  constructor(
    readonly kind: PlannerProblemKind,
    message: string,
  ) {
    super(message);
    this.name = 'PlannerProblem';
  }
}

interface ErrorLike {
  code?: unknown;
  message?: unknown;
}

export function toPlannerProblem(error: unknown): PlannerProblem {
  if (error instanceof PlannerProblem) return error;
  const e = (error ?? {}) as ErrorLike;
  const code = typeof e.code === 'string' ? e.code : '';
  const message = typeof e.message === 'string' ? e.message : '';
  if ((code === 'PD001' || code === 'PD002') && message) {
    return new PlannerProblem('limit', message);
  }
  if (
    (error instanceof TypeError && /fetch|network/i.test(message)) ||
    (!code && /failed to fetch|networkerror|network request failed|load failed/i.test(message))
  ) {
    return new PlannerProblem('offline', PLANNER_MESSAGES.offline);
  }
  return new PlannerProblem('failed', PLANNER_MESSAGES.failed);
}
