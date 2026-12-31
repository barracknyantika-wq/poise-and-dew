import { describe, expect, it } from 'vitest';
import {
  GLOW_BASELINE,
  glowScore,
  surveyCoverage,
  type GlowArea,
  type GlowDay,
  type GlowInput,
  type GlowStep,
} from './glowScore';

const TODAY = '2026-12-30';
const NO_SURVEY = { skin: false, hair: false, nails: false };
const ALL_SURVEY = { skin: true, hair: true, nails: true };

function dayKey(offset: number) {
  const d = new Date(Date.UTC(2026, 11, 30) - offset * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/** `count` days ending today (offset 0) going back, each with the given steps. */
function days(count: number, steps: (offset: number) => GlowStep[], from = 0): GlowDay[] {
  return Array.from({ length: count }, (_, i) => ({
    date: dayKey(from + i),
    steps: steps(from + i),
  }));
}

const fullDay = (): GlowStep[] => [
  { area: 'skin', done: true },
  { area: 'hair', done: true },
  { area: 'nails', done: true },
];

describe('glowScore', () => {
  it('gives a friendly starting score with no data, never NaN', () => {
    const empty = glowScore({ days: [], visits: [], survey: NO_SURVEY }, TODAY);
    expect(Number.isNaN(empty.score)).toBe(false);
    expect(empty.score).toBeGreaterThanOrEqual(40);
    expect(empty.parts).toEqual({
      skin: GLOW_BASELINE.areaNotAnswered,
      hair: GLOW_BASELINE.areaNotAnswered,
      nails: GLOW_BASELINE.areaNotAnswered,
      routine: GLOW_BASELINE.routine,
      streak: 0,
      visits: GLOW_BASELINE.visits,
    });
    expect(empty.deltaPercent).toBeNull();
    expect(empty.streakDays).toBe(0);
  });

  it('a finished survey lifts the starting score a little', () => {
    const none = glowScore({ days: [], visits: [], survey: NO_SURVEY }, TODAY).score;
    const all = glowScore({ days: [], visits: [], survey: ALL_SURVEY }, TODAY).score;
    expect(all).toBeGreaterThan(none);
    expect(all).toBeLessThan(60);
  });

  it('a perfect month scores 100', () => {
    const r = glowScore(
      {
        days: days(30, fullDay),
        visits: [{ date: dayKey(5), status: 'kept' }],
        survey: ALL_SURVEY,
      },
      TODAY,
    );
    expect(r.score).toBe(100);
    expect(r.parts).toEqual({
      skin: 100,
      hair: 100,
      nails: 100,
      routine: 100,
      streak: 100,
      visits: 100,
    });
    expect(r.streakDays).toBe(30);
  });

  it('a missed visit lowers Visits, a kept one keeps it full', () => {
    const base: Omit<GlowInput, 'visits'> = { days: days(30, fullDay), survey: ALL_SURVEY };
    const kept = glowScore({ ...base, visits: [{ date: dayKey(3), status: 'kept' }] }, TODAY);
    const mixed = glowScore(
      {
        ...base,
        visits: [
          { date: dayKey(3), status: 'kept' },
          { date: dayKey(10), status: 'missed' },
        ],
      },
      TODAY,
    );
    expect(kept.parts.visits).toBe(100);
    expect(mixed.parts.visits).toBe(50);
    expect(mixed.score).toBeLessThan(kept.score);
  });

  it('upcoming visits and visits outside the 30 days do not count', () => {
    const r = glowScore(
      {
        days: [],
        visits: [
          { date: dayKey(-2), status: 'upcoming' },
          { date: dayKey(40), status: 'missed' },
        ],
        survey: NO_SURVEY,
      },
      TODAY,
    );
    expect(r.parts.visits).toBe(GLOW_BASELINE.visits);
  });

  it('scores each area from its own steps', () => {
    const r = glowScore(
      {
        days: days(10, () => [
          { area: 'skin', done: true },
          { area: 'hair', done: false },
        ]),
        visits: [],
        survey: NO_SURVEY,
      },
      TODAY,
    );
    expect(r.parts.skin).toBe(100);
    expect(r.parts.hair).toBe(0);
    expect(r.parts.nails).toBe(GLOW_BASELINE.areaNotAnswered);
    expect(r.parts.routine).toBe(50);
  });

  it('counts the streak back from today, and an open today does not break it', () => {
    const steps = (offset: number): GlowStep[] =>
      offset === 0
        ? [
            { area: 'skin', done: true },
            { area: 'skin', done: false },
          ]
        : offset <= 7
          ? fullDay()
          : [{ area: 'skin', done: false }];
    const r = glowScore({ days: days(20, steps), visits: [], survey: NO_SURVEY }, TODAY);
    expect(r.streakDays).toBe(7);
    expect(r.parts.streak).toBe(50);
  });

  it('a broken day ends the streak', () => {
    const steps = (offset: number): GlowStep[] =>
      offset === 2 ? [{ area: 'hair', done: false }] : fullDay();
    const r = glowScore({ days: days(30, steps), visits: [], survey: NO_SURVEY }, TODAY);
    expect(r.streakDays).toBe(2);
  });

  it('shows the change against the previous 30 days', () => {
    const half = (): GlowStep[] => [
      { area: 'skin', done: true },
      { area: 'skin', done: false },
    ];
    const r = glowScore(
      { days: [...days(30, fullDay), ...days(30, half, 30)], visits: [], survey: ALL_SURVEY },
      TODAY,
    );
    expect(r.deltaPercent).not.toBeNull();
    expect(r.deltaPercent!).toBeGreaterThan(0);
    const worse = glowScore(
      { days: [...days(30, half), ...days(30, fullDay, 30)], visits: [], survey: ALL_SURVEY },
      TODAY,
    );
    expect(worse.deltaPercent!).toBeLessThan(0);
  });

  it('has no change figure in her first month', () => {
    const r = glowScore({ days: days(12, fullDay), visits: [], survey: ALL_SURVEY }, TODAY);
    expect(r.deltaPercent).toBeNull();
  });

  it('stays a whole number from 0 to 100 for any input', () => {
    let seed = 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const areas: (GlowArea | 'other')[] = ['skin', 'hair', 'nails', 'other'];
    const statuses = ['kept', 'missed', 'upcoming'] as const;
    for (let run = 0; run < 200; run++) {
      const input: GlowInput = {
        days: days(Math.floor(rand() * 70), () =>
          Array.from({ length: Math.floor(rand() * 5) }, () => ({
            area: areas[Math.floor(rand() * areas.length)]!,
            done: rand() > 0.4,
          })),
        ),
        visits: Array.from({ length: Math.floor(rand() * 6) }, () => ({
          date: dayKey(Math.floor(rand() * 70) - 5),
          status: statuses[Math.floor(rand() * 3)]!,
        })),
        survey: { skin: rand() > 0.5, hair: rand() > 0.5, nails: rand() > 0.5 },
      };
      const r = glowScore(input, TODAY);
      for (const n of [r.score, ...Object.values(r.parts)]) {
        expect(Number.isInteger(n)).toBe(true);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(100);
      }
      if (r.deltaPercent !== null) expect(Number.isFinite(r.deltaPercent)).toBe(true);
    }
  });
});

describe('surveyCoverage', () => {
  it('is all false with no answers', () => {
    expect(surveyCoverage(null)).toEqual(NO_SURVEY);
    expect(surveyCoverage({})).toEqual(NO_SURVEY);
  });

  it('counts skin from the skin type only', () => {
    expect(surveyCoverage({ skinType: 'dry' })).toEqual({ skin: true, hair: false, nails: false });
  });

  it.each([
    [{ hairType: '4c' }],
    [{ hairPorosity: 'high' }],
    [{ scalpType: 'flaky' }],
    [{ hairFrequency: 'weekly' }],
  ])('counts hair from any hair question: %o', (answers) => {
    expect(surveyCoverage(answers).hair).toBe(true);
  });

  it('counts nails from type or frequency', () => {
    expect(surveyCoverage({ nailType: 'soft' }).nails).toBe(true);
    expect(surveyCoverage({ nailFrequency: 'monthly' }).nails).toBe(true);
  });

  it('ignores blank strings', () => {
    expect(surveyCoverage({ skinType: ' ', hairType: '' })).toEqual(NO_SURVEY);
  });

  it('feeds the score: answering lifts the area baseline', () => {
    const none = glowScore({ days: [], visits: [], survey: surveyCoverage({}) }, TODAY);
    const all = glowScore(
      {
        days: [],
        visits: [],
        survey: surveyCoverage({ skinType: 'dry', hairType: '4c', nailType: 'soft' }),
      },
      TODAY,
    );
    expect(all.parts.skin).toBe(GLOW_BASELINE.areaAnswered);
    expect(none.parts.skin).toBe(GLOW_BASELINE.areaNotAnswered);
    expect(all.score).toBeGreaterThan(none.score);
    expect(surveyCoverage({ skinType: 'dry', hairType: '4c', nailType: 'soft' })).toEqual(
      ALL_SURVEY,
    );
  });
});
