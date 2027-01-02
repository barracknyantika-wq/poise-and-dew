import { describe, expect, it } from 'vitest';
import { PlannerProblem, toPlannerProblem } from './errors';

describe('toPlannerProblem', () => {
  it('keeps the server wording for plan limits', () => {
    const steps = toPlannerProblem({
      code: 'PD001',
      message: 'Your plan allows 6 routine steps. Upgrade for more.',
    });
    expect(steps).toBeInstanceOf(PlannerProblem);
    expect(steps.kind).toBe('limit');
    expect(steps.message).toBe('Your plan allows 6 routine steps. Upgrade for more.');
    const visits = toPlannerProblem({
      code: 'PD002',
      message: 'Your plan allows 4 visits a month. Upgrade for more.',
    });
    expect([visits.kind, visits.message]).toEqual([
      'limit',
      'Your plan allows 4 visits a month. Upgrade for more.',
    ]);
  });

  it('knows a lost connection', () => {
    expect(toPlannerProblem(new TypeError('Failed to fetch')).kind).toBe('offline');
    expect(toPlannerProblem({ code: '', message: 'TypeError: Failed to fetch' }).kind).toBe(
      'offline',
    );
  });

  it('anything else is a calm failure, never raw database text', () => {
    const p = toPlannerProblem({ code: '42501', message: 'new row violates row-level security' });
    expect(p.kind).toBe('failed');
    expect(p.message).toBe('Something went wrong. Please try again.');
  });
});
