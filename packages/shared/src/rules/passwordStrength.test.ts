import { describe, expect, it } from 'vitest';
import { MIN_PASSWORD_LENGTH, passwordStrength } from './passwordStrength';

describe('passwordStrength', () => {
  it('is 0 for anything shorter than 8 characters, however varied', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('Ab1!xyz')).toBe(0);
    expect(MIN_PASSWORD_LENGTH).toBe(8);
  });

  it('gives one point for reaching 8 characters', () => {
    expect(passwordStrength('dewdrops')).toBe(1);
  });

  it('adds a point each for 12+ characters, mixed case, and a digit or symbol', () => {
    expect(passwordStrength('dewdropsglow')).toBe(2);
    expect(passwordStrength('Dewdrops')).toBe(2);
    expect(passwordStrength('dewdrop5')).toBe(2);
    expect(passwordStrength('Dewdrop5')).toBe(3);
    expect(passwordStrength('Dewdrops glow 2026')).toBe(4);
  });

  it('counts characters, not code units, and handles non-English letters', () => {
    expect(passwordStrength('ñandú🌸🌸🌸')).toBe(2);
    expect(passwordStrength('Ñandúsabc')).toBe(2);
  });
});
