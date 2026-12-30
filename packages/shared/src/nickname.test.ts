import { describe, expect, it } from 'vitest';
import { nicknameProblem, suggestNicknames } from './nickname';

/** A small deterministic generator for repeatable tests. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('nickname suggestions', () => {
  it('gives distinct, valid nicknames', () => {
    const names = suggestNicknames(4, seeded(7));
    expect(names).toHaveLength(4);
    expect(new Set(names).size).toBe(4);
    for (const name of names) {
      expect(nicknameProblem(name)).toBeNull();
      expect(name).toMatch(/^[A-Z][a-z]+[A-Z][a-z]+\d{1,2}$/);
    }
  });

  it('is repeatable with the same random source', () => {
    expect(suggestNicknames(3, seeded(1))).toEqual(suggestNicknames(3, seeded(1)));
  });

  it('never loops forever when the random source repeats', () => {
    expect(suggestNicknames(4, () => 0)).toEqual(['DewyRose1']);
  });
});

describe('nickname checks', () => {
  it.each([
    ['DewyRose42', null],
    ['ab', 'length'],
    ['a'.repeat(25), 'length'],
    ['_rose', 'characters'],
    ['rose glow', 'characters'],
    ['rose.glow-7', null],
  ])('%s → %s', (name, expected) => {
    expect(nicknameProblem(name)).toBe(expected);
  });
});
