import { describe, expect, it } from 'vitest';
import {
  ESSENTIAL_MAX_ROUTINE_STEPS,
  ESSENTIAL_MAX_VISITS_PER_MONTH,
  validateNewStep,
  validateNewVisit,
} from './limits';

describe('validateNewStep', () => {
  it('trims and accepts 1 to 60 characters under the limit', () => {
    expect(validateNewStep('  Lip balm ', 2, 6)).toEqual({ ok: true, name: 'Lip balm' });
    expect(validateNewStep('a'.repeat(60), 0, null)).toEqual({ ok: true, name: 'a'.repeat(60) });
  });

  it('refuses an empty or too long name', () => {
    expect(validateNewStep('   ', 0, null)).toMatchObject({ ok: false, problem: 'empty' });
    expect(validateNewStep('a'.repeat(61), 0, null)).toMatchObject({
      ok: false,
      problem: 'too_long',
    });
  });

  it('uses the server wording (PD001) at the Essential limit', () => {
    expect(validateNewStep('Toner', ESSENTIAL_MAX_ROUTINE_STEPS, 6)).toEqual({
      ok: false,
      problem: 'limit',
      message: 'Your plan allows 6 routine steps. Upgrade for more.',
    });
    expect(validateNewStep('Toner', 5, 6).ok).toBe(true);
    expect(validateNewStep('Toner', 99, null).ok).toBe(true);
  });
});

describe('validateNewVisit', () => {
  it('uses the server wording (PD002) at 4 visits a month', () => {
    expect(validateNewVisit(3, ESSENTIAL_MAX_VISITS_PER_MONTH)).toEqual({ ok: true });
    expect(validateNewVisit(4, 4)).toEqual({
      ok: false,
      problem: 'limit',
      message: 'Your plan allows 4 visits a month. Upgrade for more.',
    });
    expect(validateNewVisit(40, null)).toEqual({ ok: true });
  });
});
