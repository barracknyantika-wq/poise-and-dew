// Sample planner history for Today (task 1.7): 60 days of ticked steps and a few visits, so the
// glow score, Progress chart, Visits list and insights have something to show before Phase 3
// reads her real logs from Supabase. Deterministic (no randomness), and relative to `now`.
import {
  glowScore,
  toDateKeyInZone,
  type GlowInput,
  type GlowStep,
  type InsightInput,
  type RebookingDue,
} from '@poise/shared';
import { SAMPLE_NEXT_VISIT, SAMPLE_SURVEY_ANSWERS, type SampleStep } from './data';

const DAY_MS = 86_400_000;

/** YYYY-MM-DD for `offset` days before `today` (a date key). */
export function daysBefore(today: string, offset: number): string {
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!) - offset * DAY_MS).toISOString().slice(0, 10);
}

const weekday = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay();
const WEEKLY_DAY: Record<string, number> = { Saturdays: 6, Wednesdays: 3, Sundays: 0 };

/** The steps due on a given day: every morning and evening step, weekly ones on their day. */
function dueOn(steps: SampleStep[], key: string): SampleStep[] {
  return steps.filter((s) => (s.part === 'weekly' ? WEEKLY_DAY[s.detail] === weekday(key) : true));
}

/**
 * Whether a past step was ticked. The last 12 days are all done (her 12 day streak), day 13
 * missed one, and before that a steady pattern: about 4 in 5.
 */
export function pastDone(offset: number, index: number): boolean {
  if (offset <= 12) return true;
  if (offset === 13) return index !== 1;
  const n = (offset * 7 + index * 3) % 10;
  return n < 8;
}

export interface SampleDay {
  date: string;
  due: number;
  done: number;
  steps: GlowStep[];
}

/** 60 days ending today; today uses her live ticks. */
export function sampleHistory(
  now: Date,
  steps: SampleStep[],
  done: Record<string, boolean>,
): SampleDay[] {
  const today = toDateKeyInZone(now);
  return Array.from({ length: 60 }, (_, offset) => {
    const date = daysBefore(today, offset);
    // Steps added from Recommended start counting from today.
    const due = dueOn(
      steps.filter((s) => offset === 0 || !s.suggestionId),
      date,
    );
    const glow: GlowStep[] = due.map((s, i) => ({
      area: s.area ?? 'other',
      done: offset === 0 ? Boolean(done[s.id]) : pastDone(offset, i),
    }));
    return {
      date,
      due: glow.length,
      done: glow.filter((g) => g.done).length,
      steps: glow,
    };
  }).reverse();
}

export interface SampleVisit {
  id: string;
  service: string;
  place: string;
  date: string;
  timeLabel: string;
  status: 'kept' | 'missed' | 'upcoming';
}

/** Her visits: today's Hydrafacial and the recent past, newest first. */
export function sampleVisits(now: Date): SampleVisit[] {
  const today = toDateKeyInZone(now);
  return [
    {
      id: 'v0',
      service: SAMPLE_NEXT_VISIT.service,
      place: SAMPLE_NEXT_VISIT.place,
      date: today,
      timeLabel: SAMPLE_NEXT_VISIT.timeLabel,
      status: 'upcoming',
    },
    {
      id: 'v1',
      service: 'Silk press',
      place: 'Crown and Coil',
      date: daysBefore(today, 9),
      timeLabel: '10:00 AM',
      status: 'kept',
    },
    {
      id: 'v2',
      service: 'Gel manicure',
      place: 'Lacquer Lounge',
      date: daysBefore(today, 18),
      timeLabel: '4:00 PM',
      status: 'kept',
    },
    {
      id: 'v3',
      service: 'Brow shaping',
      place: 'Serein Skin Studio',
      date: daysBefore(today, 25),
      timeLabel: '11:30 AM',
      status: 'kept',
    },
    {
      id: 'v4',
      service: 'Pedicure',
      place: 'Lacquer Lounge',
      date: daysBefore(today, 40),
      timeLabel: '3:00 PM',
      status: 'missed',
    },
    {
      id: 'v6',
      service: 'Silk press',
      place: 'Crown and Coil',
      date: daysBefore(today, 51),
      timeLabel: '10:00 AM',
      status: 'kept',
    },
    {
      id: 'v5',
      service: 'Hydrafacial',
      place: 'Serein Skin Studio',
      date: daysBefore(today, 45),
      timeLabel: '2:30 PM',
      status: 'kept',
    },
  ];
}

/** How often she usually goes, in days (rebooking intervals; Paula to confirm the defaults). */
const SAMPLE_INTERVALS: Record<string, number> = {
  'Brow shaping': 28,
  'Gel manicure': 28,
  'Silk press': 42,
  Hydrafacial: 42,
};

export function sampleGlowInput(
  now: Date,
  steps: SampleStep[],
  done: Record<string, boolean>,
  survey: GlowInput['survey'] = {
    skin: Boolean(SAMPLE_SURVEY_ANSWERS.skinType),
    hair: Boolean(SAMPLE_SURVEY_ANSWERS.hairType),
    nails: Boolean(SAMPLE_SURVEY_ANSWERS.nailType),
  },
): GlowInput {
  return {
    days: sampleHistory(now, steps, done).map((d) => ({ date: d.date, steps: d.steps })),
    visits: sampleVisits(now).map((v) => ({ date: v.date, status: v.status })),
    survey,
  };
}

export function sampleInsightInput(
  now: Date,
  steps: SampleStep[],
  done: Record<string, boolean>,
): InsightInput {
  const today = toDateKeyInZone(now);
  const history = sampleHistory(now, steps, done);
  const yesterday = history[history.length - 2];
  const yesterdaySteps = dueOn(
    steps.filter((s) => !s.suggestionId),
    daysBefore(today, 1),
  );
  const lastKept = new Map<string, string>();
  for (const v of sampleVisits(now)) {
    if (v.status === 'kept' && !lastKept.has(v.service)) lastKept.set(v.service, v.date);
  }
  const upcoming = new Set(
    sampleVisits(now)
      .filter((v) => v.status === 'upcoming')
      .map((v) => v.service),
  );
  const rebooking: RebookingDue[] = [...lastKept]
    .filter(([service]) => !upcoming.has(service) && SAMPLE_INTERVALS[service])
    .map(([service, lastVisit]) => ({ service, lastVisit, everyDays: SAMPLE_INTERVALS[service]! }));
  return {
    today,
    todaySteps: steps
      .filter((s) => s.part === 'morning')
      .map((s) => ({ name: s.name, part: s.part, done: Boolean(done[s.id]) })),
    missedYesterday: yesterday
      ? yesterdaySteps.filter((_, i) => !yesterday.steps[i]?.done).map((s) => s.name)
      : [],
    morningStepNames: steps.filter((s) => s.part === 'morning').map((s) => s.name),
    rebooking,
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

/** The three tiles on Me, from the same planner data Today uses (sample until Phase 3). */
export function meStats(now: Date, steps: SampleStep[], done: Record<string, boolean>): MeStats {
  const today = toDateKeyInZone(now);
  const since = daysBefore(today, 29);
  const streak = glowScore(sampleGlowInput(now, steps, done), today).streakDays;
  const visitsKept = sampleVisits(now).filter(
    (v) => v.status === 'kept' && v.date >= since && v.date <= today,
  ).length;
  const stepsDone = sampleHistory(now, steps, done)
    .filter((d) => d.date >= since)
    .reduce((sum, d) => sum + d.done, 0);
  return { streak, visitsKept, stepsDone };
}
