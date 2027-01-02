// What Today and Me show, worked out from her planner rows (task 1.13; replaces the sample
// history of task 1.7). Day boundaries are her own time zone's.
import {
  addDays,
  dayKey,
  glowScore,
  isDueOn,
  toTimeInZone,
  type Completion,
  type GlowInput,
  type GlowStep,
  type Step,
  type Visit,
} from '@poise/shared';
import { formatTime } from './view';

export interface HistoryDay {
  date: string;
  due: number;
  done: number;
  steps: GlowStep[];
}

const doneSet = (completions: Completion[]) =>
  new Set(completions.map((c) => `${c.stepId}|${c.date}`));

/** The last `days` days ending today, oldest first: what was due and what she ticked. */
export function historyFrom(
  steps: Step[],
  completions: Completion[],
  today: string,
  days = 60,
): HistoryDay[] {
  const done = doneSet(completions);
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - days + 1);
    const glow = steps
      .filter((s) => isDueOn(s, date))
      .map((s) => ({ area: s.area, done: done.has(`${s.id}|${date}`) }));
    return { date, due: glow.length, done: glow.filter((g) => g.done).length, steps: glow };
  });
}

export interface VisitRow {
  id: string;
  service: string;
  place: string;
  date: string;
  timeLabel: string;
  status: 'kept' | 'missed' | 'upcoming';
}

/**
 * Her visits for Today's Visits tab, newest first: kept (completed, or booked and now past),
 * missed (cancelled, in the past) and upcoming (booked, still ahead).
 */
export function visitRows(visits: Visit[], timeZone: string, now: Date): VisitRow[] {
  return visits
    .flatMap((v): VisitRow[] => {
      const at = new Date(v.startsAt);
      const past = at <= now;
      const status =
        v.status === 'completed'
          ? 'kept'
          : v.status === 'cancelled'
            ? past
              ? 'missed'
              : null
            : past
              ? 'kept'
              : 'upcoming';
      if (!status) return [];
      return [
        {
          id: v.id,
          service: v.service,
          place: [v.venueName, v.venueArea].filter(Boolean).join(', '),
          date: dayKey(at, timeZone),
          timeLabel: formatTime(toTimeInZone(at, timeZone)),
          status,
        },
      ];
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.timeLabel.localeCompare(a.timeLabel));
}

/** Her next booked visit still ahead, if any. */
export function nextVisit(visits: Visit[], now: Date): Visit | null {
  return (
    visits
      .filter((v) => v.status === 'scheduled' && new Date(v.startsAt) > now)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))[0] ?? null
  );
}

export function glowInputFrom(
  steps: Step[],
  completions: Completion[],
  visits: Visit[],
  timeZone: string,
  now: Date,
  survey: GlowInput['survey'],
): GlowInput {
  const today = dayKey(now, timeZone);
  return {
    days: historyFrom(steps, completions, today).map((d) => ({ date: d.date, steps: d.steps })),
    visits: visitRows(visits, timeZone, now).map((v) => ({ date: v.date, status: v.status })),
    survey,
  };
}

export interface MeStats {
  /** Full days in a row (the glow score's streak). */
  streak: number;
  /** Visits kept in the last 30 days. */
  visitsKept: number;
  /** Routine steps ticked in the last 30 days. */
  stepsDone: number;
}

/** The three tiles on Me, from the same rows Today uses. */
export function meStatsFrom(
  steps: Step[],
  completions: Completion[],
  visits: Visit[],
  timeZone: string,
  now: Date,
): MeStats {
  const today = dayKey(now, timeZone);
  const since = addDays(today, -29);
  const streak = glowScore(
    glowInputFrom(steps, completions, visits, timeZone, now, {
      skin: false,
      hair: false,
      nails: false,
    }),
    today,
  ).streakDays;
  const visitsKept = visitRows(visits, timeZone, now).filter(
    (v) => v.status === 'kept' && v.date >= since && v.date <= today,
  ).length;
  const stepsDone = completions.filter((c) => c.date >= since && c.date <= today).length;
  return { streak, visitsKept, stepsDone };
}
