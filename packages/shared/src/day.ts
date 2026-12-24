import { DEFAULT_TIME_ZONE, toTimeInZone } from './time';

export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

/** Morning 05:00–11:59, afternoon 12:00–16:59, evening 17:00–20:59, night otherwise (in the member's zone). */
export function partOfDay(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): PartOfDay {
  const hour = Number(toTimeInZone(instant, timeZone).slice(0, 2));
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export type Salutation = 'Good morning' | 'Good afternoon' | 'Good evening';

/** Morning from 05:00, afternoon from 12:00, evening from 17:00 (through the night). */
export function salutation(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): Salutation {
  const part = partOfDay(instant, timeZone);
  if (part === 'morning') return 'Good morning';
  if (part === 'afternoon') return 'Good afternoon';
  return 'Good evening';
}

export interface GreetingParts {
  salutation: Salutation;
  /** First name, or null when the profile has none (then no comma is shown). */
  name: string | null;
}

/** First name from a display name ("Amara Wanjiru" -> "Amara"); null for blank input. */
export function firstName(displayName: string | null | undefined): string | null {
  const first = (displayName ?? '').trim().split(/\s+/)[0] ?? '';
  return first.length > 0 ? first : null;
}

export function greetingParts(
  instant: Date,
  displayName?: string | null,
  timeZone: string = DEFAULT_TIME_ZONE,
): GreetingParts {
  return { salutation: salutation(instant, timeZone), name: firstName(displayName) };
}

/** Plain text: "Good morning, Amara" or "Good morning". */
export function greeting(
  instant: Date,
  displayName?: string | null,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const parts = greetingParts(instant, displayName, timeZone);
  return parts.name ? `${parts.salutation}, ${parts.name}` : parts.salutation;
}

/** "TUESDAY, 22 DECEMBER" style eyebrow (caller applies the uppercase styling). */
export function longDate(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${get('weekday')}, ${get('day')} ${get('month')}`;
}

export interface DayProgress {
  done: number;
  total: number;
  /** 0..1 */
  fraction: number;
  /** Warm, short line under the count. */
  message: string;
}

export function dayProgress(done: number, total: number): DayProgress {
  const safeTotal = Math.max(0, Math.floor(total));
  const safeDone = Math.min(safeTotal, Math.max(0, Math.floor(done)));
  const fraction = safeTotal === 0 ? 0 : safeDone / safeTotal;
  const left = safeTotal - safeDone;
  let message: string;
  if (safeTotal === 0) message = 'Nothing planned today. Enjoy the calm.';
  else if (left === 0) message = 'Your drop is full. Beautifully done.';
  else if (safeDone === 0) message = 'Your first step starts your glow.';
  else if (left === 1) message = 'One more fills your drop.';
  else message = `${left} more fill your drop.`;
  return { done: safeDone, total: safeTotal, fraction, message };
}

/** "In 3 hours", "In 45 min", "Now", "Earlier today" for a visit later the same day or soon after. */
export function timeUntil(target: Date, now: Date): string {
  const minutes = Math.round((target.getTime() - now.getTime()) / 60_000);
  if (minutes < -1) return 'Earlier today';
  if (minutes <= 1) return 'Now';
  if (minutes < 60) return `In ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? 'In 1 hour' : `In ${hours} hours`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
}
