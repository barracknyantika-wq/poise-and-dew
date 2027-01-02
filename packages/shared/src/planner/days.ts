// Day boundaries in her own time zone (task 1.13). Ticks, streaks and "today" use these; the
// database's private.step_due_on mirrors isDueOn.
import { toDateKeyInZone } from '../time';
import type { Step } from './types';

const DAY_MS = 86_400_000;

const keyToUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};

/** YYYY-MM-DD for `instant` in `timeZone`. */
export const dayKey = (instant: Date, timeZone: string): string =>
  toDateKeyInZone(instant, timeZone);

export function addDays(key: string, days: number): string {
  return new Date(keyToUtc(key) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday, like Postgres `extract(dow ...)`. */
export const weekdayOf = (key: string): number => new Date(keyToUtc(key)).getUTCDay();

export const daysBetween = (from: string, to: string): number =>
  Math.round((keyToUtc(to) - keyToUtc(from)) / DAY_MS);

/** Whether a step is due on a day (daily, every other day from its start, or chosen weekdays). */
export function isDueOn(
  step: Pick<Step, 'cadence' | 'weekdays' | 'startDate' | 'active'>,
  key: string,
): boolean {
  if (!step.active || key < step.startDate) return false;
  if (step.cadence === 'daily') return true;
  if (step.cadence === 'every_other_day') return daysBetween(step.startDate, key) % 2 === 0;
  return step.weekdays.includes(weekdayOf(key));
}

/** Minutes `timeZone` is ahead of UTC at `instant`. */
function offsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return Math.round((asUtc - instant.getTime()) / 60_000);
}

/** The UTC instant for a local date and "HH:MM" in `timeZone` (for saving visits). */
export function zonedToUtc(key: string, time: string, timeZone: string): Date {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const guess = keyToUtc(key) + (h * 60 + m) * 60_000;
  const first = offsetMinutes(new Date(guess), timeZone);
  let at = guess - first * 60_000;
  const second = offsetMinutes(new Date(at), timeZone);
  if (second !== first) at = guess - second * 60_000;
  return new Date(at);
}
