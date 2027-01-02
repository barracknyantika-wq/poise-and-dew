import { describe, expect, it } from 'vitest';
import { dayKey } from './days';
import { streakDays } from './streak';

const d = (done: boolean[]) => done.map((x) => ({ done: x }));

describe('streakDays', () => {
  it('counts full days back from today', () => {
    const days = new Map([
      ['2027-01-03', d([true, true])],
      ['2027-01-02', d([true])],
      ['2027-01-01', d([true, false])],
    ]);
    expect(streakDays(days, '2027-01-03')).toBe(2);
  });

  it('an open (partly done) today does not break it', () => {
    const days = new Map([
      ['2027-01-03', d([true, false])],
      ['2027-01-02', d([true])],
      ['2027-01-01', d([true])],
    ]);
    expect(streakDays(days, '2027-01-03')).toBe(2);
  });

  it('days with nothing due neither count nor break it', () => {
    const days = new Map([
      ['2027-01-03', d([true])],
      ['2027-01-01', d([true])],
    ]);
    expect(streakDays(days, '2027-01-03')).toBe(2);
  });

  it('crosses midnight in her time zone, not in UTC', () => {
    // 22:30 UTC on 2 Jan is 01:30 on 3 Jan in Nairobi: "today" is the 3rd, still open.
    const today = dayKey(new Date('2027-01-02T22:30:00Z'), 'Africa/Nairobi');
    expect(today).toBe('2027-01-03');
    const days = new Map([
      ['2027-01-03', d([false])],
      ['2027-01-02', d([true])],
    ]);
    expect(streakDays(days, today)).toBe(1);
  });
});
