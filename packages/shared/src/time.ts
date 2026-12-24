/**
 * Time rules for Poise and Dew:
 * - Timestamps are stored in UTC (ISO 8601 strings / timestamptz).
 * - A member's local calendar day is computed in her profile time zone,
 *   which defaults to Africa/Nairobi.
 */
export const DEFAULT_TIME_ZONE = 'Africa/Nairobi';

/** Calendar day (YYYY-MM-DD) for an instant, as seen in the given IANA time zone. */
export function toDateKeyInZone(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Wall-clock time (HH:mm, 24h) for an instant, as seen in the given IANA time zone. */
export function toTimeInZone(instant: Date, timeZone: string = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(instant);
}
