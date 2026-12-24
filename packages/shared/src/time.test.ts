import { describe, expect, it } from 'vitest';
import { DEFAULT_TIME_ZONE, toDateKeyInZone, toTimeInZone } from './time';

describe('time helpers', () => {
  it('defaults to Africa/Nairobi', () => {
    expect(DEFAULT_TIME_ZONE).toBe('Africa/Nairobi');
  });

  it('rolls the calendar day over at Nairobi midnight, not UTC midnight', () => {
    const lateNewYearsEveUtc = new Date('2026-12-31T22:30:00Z');
    expect(toDateKeyInZone(lateNewYearsEveUtc)).toBe('2027-01-01');
    expect(toDateKeyInZone(lateNewYearsEveUtc, 'UTC')).toBe('2026-12-31');
  });

  it('shows Nairobi wall-clock time (UTC+3)', () => {
    expect(toTimeInZone(new Date('2026-12-22T11:30:00Z'))).toBe('14:30');
  });
});
