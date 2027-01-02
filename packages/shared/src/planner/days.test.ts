import { describe, expect, it } from 'vitest';
import { addDays, dayKey, isDueOn, weekdayOf, zonedToUtc } from './days';

const step = (over: Partial<Parameters<typeof isDueOn>[0]> = {}) => ({
  cadence: 'daily' as const,
  weekdays: [] as number[],
  startDate: '2027-01-01',
  active: true,
  ...over,
});

describe('day boundaries in her time zone', () => {
  it('21:30 UTC on 31 Dec is already 1 Jan in Nairobi, still 31 Dec in UTC', () => {
    const at = new Date('2026-12-31T21:30:00Z');
    expect(dayKey(at, 'Africa/Nairobi')).toBe('2027-01-01');
    expect(dayKey(at, 'UTC')).toBe('2026-12-31');
  });

  it('one minute before midnight in Nairobi is still the old day', () => {
    expect(dayKey(new Date('2027-01-01T20:59:00Z'), 'Africa/Nairobi')).toBe('2027-01-01');
    expect(dayKey(new Date('2027-01-01T21:00:00Z'), 'Africa/Nairobi')).toBe('2027-01-02');
  });

  it('adds days across months and years, and names the weekday like Postgres', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(weekdayOf('2027-01-03')).toBe(0); // a Sunday
    expect(weekdayOf('2027-01-04')).toBe(1);
  });

  it('turns a local date and time into UTC', () => {
    expect(zonedToUtc('2027-06-10', '10:00', 'Africa/Nairobi').toISOString()).toBe(
      '2027-06-10T07:00:00.000Z',
    );
    expect(zonedToUtc('2027-06-10', '00:30', 'Africa/Nairobi').toISOString()).toBe(
      '2027-06-09T21:30:00.000Z',
    );
    // A zone with summer time: London is UTC+1 in June.
    expect(zonedToUtc('2027-06-10', '10:00', 'Europe/London').toISOString()).toBe(
      '2027-06-10T09:00:00.000Z',
    );
  });
});

describe('isDueOn (mirrors private.step_due_on)', () => {
  it('daily from the start date, never before it or when paused', () => {
    expect(isDueOn(step(), '2027-01-05')).toBe(true);
    expect(isDueOn(step(), '2026-12-31')).toBe(false);
    expect(isDueOn(step({ active: false }), '2027-01-05')).toBe(false);
  });

  it('every other day counts from the start date', () => {
    const s = step({ cadence: 'every_other_day' });
    expect(['2027-01-01', '2027-01-02', '2027-01-03'].map((d) => isDueOn(s, d))).toEqual([
      true,
      false,
      true,
    ]);
  });

  it('chosen weekdays only', () => {
    const s = step({ cadence: 'weekdays', weekdays: [3, 6] }); // Wednesday, Saturday
    expect(isDueOn(s, '2027-01-06')).toBe(true);
    expect(isDueOn(s, '2027-01-07')).toBe(false);
    expect(isDueOn(s, '2027-01-09')).toBe(true);
  });
});
