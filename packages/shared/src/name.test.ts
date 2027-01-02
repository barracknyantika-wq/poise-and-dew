import { describe, expect, it } from 'vitest';
import { displayName } from './name';

describe('displayName', () => {
  it.each([
    ['NIFA', 'Nifa'],
    ['nifa', 'Nifa'],
    ['wanjiru kamau', 'Wanjiru Kamau'],
    ['MARY-JANE', 'Mary-Jane'],
    ["o'brien", "O'Brien"],
    ['  amara   njeri ', 'Amara Njeri'],
    ['élodie', 'Élodie'],
  ])('%s becomes %s', (typed, shown) => {
    expect(displayName(typed)).toBe(shown);
  });

  it.each(['McKenzie', 'deAnna', 'Nifa'])('keeps her own mix of cases: %s', (typed) => {
    expect(displayName(typed)).toBe(typed);
  });

  it('is empty for no name', () => {
    expect(displayName(null)).toBe('');
    expect(displayName(undefined)).toBe('');
    expect(displayName('   ')).toBe('');
  });
});
