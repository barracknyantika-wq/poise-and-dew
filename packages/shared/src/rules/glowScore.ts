// Glow score on Today (task 1.7): a friendly 0 to 100 summary of how her planner went over the
// last 30 days. It counts what she did in the app (steps ticked, streak, visits kept, survey
// answered). It is NOT skin analysis and makes no medical or cosmetic claim.
// Pure function, no I/O. Formula documented in docs/DECISIONS.md (30 Dec 2026, task 1.7).

import type { SurveyAnswers } from './forYou';

export type GlowArea = 'skin' | 'hair' | 'nails';

/** One routine step that was due on a day, and whether she ticked it. */
export interface GlowStep {
  /** Which area the step looks after; `other` counts for Routine only. */
  area: GlowArea | 'other';
  done: boolean;
}

export interface GlowDay {
  /** Africa/Nairobi date key, YYYY-MM-DD. */
  date: string;
  steps: GlowStep[];
}

export interface GlowVisit {
  date: string;
  status: 'kept' | 'missed' | 'upcoming';
}

export interface GlowInput {
  days: GlowDay[];
  visits: GlowVisit[];
  /** Which survey sections she answered (all optional). */
  survey: Record<GlowArea, boolean>;
}

export interface GlowParts {
  skin: number;
  hair: number;
  nails: number;
  routine: number;
  streak: number;
  visits: number;
}

export interface GlowScore {
  /** 0 to 100, whole number. */
  score: number;
  parts: GlowParts;
  /** Full days in a row, ending today (or yesterday while today is still open). */
  streakDays: number;
  /** Change against the previous 30 days, in percent; null when there is nothing to compare. */
  deltaPercent: number | null;
}

export const GLOW_WINDOW_DAYS = 30;
/** A 14 day streak fills the Streak part. */
export const GLOW_STREAK_FULL_DAYS = 14;
export const GLOW_WEIGHTS = { routine: 0.35, areas: 0.35, streak: 0.15, visits: 0.15 } as const;
/** Starting values when there is no data yet, so a new member sees a kind number, never NaN. */
export const GLOW_BASELINE = {
  routine: 60,
  areaAnswered: 65,
  areaNotAnswered: 50,
  visits: 70,
} as const;

const DAY_MS = 86_400_000;

function keyToUtc(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

function addDays(key: string, days: number): string {
  return new Date(keyToUtc(key) + days * DAY_MS).toISOString().slice(0, 10);
}

const clamp = (n: number) => (Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0);
const pct = (num: number, den: number, fallback: number) =>
  den > 0 ? clamp((num / den) * 100) : fallback;

/** Full days in a row ending at `end`; an open (partly done) `end` day does not break it. */
function streakEnding(byDate: Map<string, GlowStep[]>, end: string): number {
  let count = 0;
  let key = end;
  const first = byDate.get(key);
  if (first && first.length > 0 && !first.every((s) => s.done)) key = addDays(key, -1);
  // Days with nothing due neither count nor break the run; stop after a long gap of no data.
  let quiet = 0;
  for (let i = 0; i < 400 && quiet < 7; i++, key = addDays(key, -1)) {
    const steps = byDate.get(key);
    if (!steps || steps.length === 0) {
      quiet++;
      continue;
    }
    quiet = 0;
    if (!steps.every((s) => s.done)) break;
    count++;
  }
  return count;
}

interface WindowResult {
  score: number;
  parts: GlowParts;
  streakDays: number;
  hasData: boolean;
}

function scoreWindow(input: GlowInput, byDate: Map<string, GlowStep[]>, end: string): WindowResult {
  const start = addDays(end, -(GLOW_WINDOW_DAYS - 1));
  const inWindow = (d: string) => d >= start && d <= end;

  const due = { all: 0, skin: 0, hair: 0, nails: 0 };
  const done = { all: 0, skin: 0, hair: 0, nails: 0 };
  for (const [date, steps] of byDate) {
    if (!inWindow(date)) continue;
    for (const s of steps) {
      due.all++;
      if (s.done) done.all++;
      if (s.area !== 'other') {
        due[s.area]++;
        if (s.done) done[s.area]++;
      }
    }
  }

  let kept = 0;
  let missed = 0;
  for (const v of input.visits) {
    if (!inWindow(v.date)) continue;
    if (v.status === 'kept') kept++;
    else if (v.status === 'missed') missed++;
  }

  const area = (a: GlowArea) =>
    pct(
      done[a],
      due[a],
      input.survey[a] ? GLOW_BASELINE.areaAnswered : GLOW_BASELINE.areaNotAnswered,
    );
  const streakDays = streakEnding(byDate, end);
  const parts: GlowParts = {
    skin: area('skin'),
    hair: area('hair'),
    nails: area('nails'),
    routine: pct(done.all, due.all, GLOW_BASELINE.routine),
    streak: clamp((streakDays / GLOW_STREAK_FULL_DAYS) * 100),
    visits: pct(kept, kept + missed, GLOW_BASELINE.visits),
  };
  const areas = (parts.skin + parts.hair + parts.nails) / 3;
  const score = clamp(
    GLOW_WEIGHTS.routine * parts.routine +
      GLOW_WEIGHTS.areas * areas +
      GLOW_WEIGHTS.streak * parts.streak +
      GLOW_WEIGHTS.visits * parts.visits,
  );
  return { score, parts, streakDays, hasData: due.all > 0 || kept + missed > 0 };
}

const roundParts = (p: GlowParts): GlowParts => ({
  skin: Math.round(p.skin),
  hair: Math.round(p.hair),
  nails: Math.round(p.nails),
  routine: Math.round(p.routine),
  streak: Math.round(p.streak),
  visits: Math.round(p.visits),
});

/**
 * Her glow score for the 30 days ending `today` (a YYYY-MM-DD key in her time zone), with the
 * change against the 30 days before that.
 */
export function glowScore(input: GlowInput, today: string): GlowScore {
  const byDate = new Map<string, GlowStep[]>();
  for (const day of input.days) {
    byDate.set(day.date, [...(byDate.get(day.date) ?? []), ...day.steps]);
  }
  const now = scoreWindow(input, byDate, today);
  const before = scoreWindow(input, byDate, addDays(today, -GLOW_WINDOW_DAYS));
  const score = Math.round(now.score);
  const previous = Math.round(before.score);
  const deltaPercent =
    before.hasData && previous > 0 ? Math.round(((score - previous) / previous) * 100) : null;
  return { score, parts: roundParts(now.parts), streakDays: now.streakDays, deltaPercent };
}

const answered = (v: string | null | undefined) => typeof v === 'string' && v.trim().length > 0;

/**
 * Which survey areas she answered (the glow score's survey coverage). Hair counts any hair
 * question (pattern, porosity, scalp or wash-day frequency); nails count type or frequency.
 */
export function surveyCoverage(
  answers: SurveyAnswers | null | undefined,
): Record<GlowArea, boolean> {
  if (!answers) return { skin: false, hair: false, nails: false };
  return {
    skin: answered(answers.skinType),
    hair:
      answered(answers.hairType) ||
      answered(answers.hairPorosity) ||
      answered(answers.scalpType) ||
      answered(answers.hairFrequency),
    nails: answered(answers.nailType) || answered(answers.nailFrequency),
  };
}
