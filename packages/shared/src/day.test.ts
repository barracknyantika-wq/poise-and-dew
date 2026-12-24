import { describe, expect, it } from 'vitest';
import {
  dayProgress,
  firstName,
  greeting,
  greetingParts,
  longDate,
  partOfDay,
  timeUntil,
} from './day';

// Nairobi is UTC+3 all year.
const nairobi = (hhmm: string) => new Date(`2026-12-22T${hhmm}:00+03:00`);

describe('partOfDay (Africa/Nairobi)', () => {
  it.each([
    ['05:00', 'morning'],
    ['11:59', 'morning'],
    ['12:00', 'afternoon'],
    ['16:59', 'afternoon'],
    ['17:00', 'evening'],
    ['20:59', 'evening'],
    ['21:00', 'night'],
    ['04:59', 'night'],
  ])('%s is %s', (time, part) => {
    expect(partOfDay(nairobi(time))).toBe(part);
  });

  it('uses the member time zone, not the device clock', () => {
    // 06:00 UTC is 09:00 in Nairobi (morning) but 01:00 in New York (night).
    const instant = new Date('2026-12-22T06:00:00Z');
    expect(partOfDay(instant)).toBe('morning');
    expect(partOfDay(instant, 'America/New_York')).toBe('night');
  });
});

describe('greeting', () => {
  it.each([
    ['05:00', 'Good morning, Amara'],
    ['11:59', 'Good morning, Amara'],
    ['12:00', 'Good afternoon, Amara'],
    ['16:59', 'Good afternoon, Amara'],
    ['17:00', 'Good evening, Amara'],
    ['23:30', 'Good evening, Amara'],
    ['04:59', 'Good evening, Amara'],
  ])('%s says "%s"', (time, text) => {
    expect(greeting(nairobi(time), 'Amara')).toBe(text);
  });

  it('uses only the first name', () => {
    expect(greeting(nairobi('09:00'), '  Amara Wanjiru ')).toBe('Good morning, Amara');
  });

  it('drops the comma when there is no name', () => {
    expect(greeting(nairobi('09:00'))).toBe('Good morning');
    expect(greeting(nairobi('09:00'), '   ')).toBe('Good morning');
    expect(greetingParts(nairobi('13:00'), null)).toEqual({
      salutation: 'Good afternoon',
      name: null,
    });
  });

  it('firstName handles blanks', () => {
    expect(firstName(undefined)).toBeNull();
    expect(firstName('Amara')).toBe('Amara');
  });
});

describe('longDate', () => {
  it('matches the design eyebrow', () => {
    expect(longDate(nairobi('08:30'))).toBe('Tuesday, 22 December');
  });
});

describe('dayProgress', () => {
  it('matches the design copy at 3 of 4', () => {
    expect(dayProgress(3, 4)).toEqual({
      done: 3,
      total: 4,
      fraction: 0.75,
      message: 'One more fills your drop.',
    });
  });

  it('covers empty, none done, several left and full', () => {
    expect(dayProgress(0, 0).fraction).toBe(0);
    expect(dayProgress(0, 4).message).toBe('Your first step starts your glow.');
    expect(dayProgress(1, 4).message).toBe('3 more fill your drop.');
    expect(dayProgress(4, 4).message).toBe('Your drop is full. Beautifully done.');
  });

  it('clamps bad input', () => {
    expect(dayProgress(9, 4)).toMatchObject({ done: 4, fraction: 1 });
    expect(dayProgress(-2, 4)).toMatchObject({ done: 0, fraction: 0 });
  });
});

describe('timeUntil', () => {
  const now = nairobi('11:30');
  it.each([
    ['14:30', 'In 3 hours'],
    ['12:30', 'In 1 hour'],
    ['12:15', 'In 45 min'],
    ['11:31', 'Now'],
    ['10:00', 'Earlier today'],
  ])('%s from 11:30 is "%s"', (time, text) => {
    expect(timeUntil(nairobi(time), now)).toBe(text);
  });

  it('handles tomorrow and later', () => {
    expect(timeUntil(new Date('2026-12-23T11:30:00+03:00'), now)).toBe('Tomorrow');
    expect(timeUntil(new Date('2026-12-25T11:30:00+03:00'), now)).toBe('In 3 days');
  });
});
