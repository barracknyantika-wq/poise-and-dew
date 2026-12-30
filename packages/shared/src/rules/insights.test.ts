import { describe, expect, it } from 'vitest';
import { REBOOK_NOTICE_DAYS, todaysInsights, type InsightInput } from './insights';

const base: InsightInput = {
  today: '2026-12-30',
  todaySteps: [],
  missedYesterday: [],
  morningStepNames: ['Gentle cleanser', 'SPF 30+'],
  rebooking: [],
};
const step = (name: string, done: boolean) => ({ name, part: 'morning' as const, done });
const ids = (input: InputLike) => todaysInsights({ ...base, ...input }).map((i) => i.id);
type InputLike = Partial<InsightInput>;

describe('todaysInsights', () => {
  it('shows nothing without data, and never a UV card', () => {
    expect(todaysInsights({ ...base, morningStepNames: [] })).toEqual([]);
    const all = todaysInsights({
      ...base,
      todaySteps: [step('A', true)],
      missedYesterday: ['B'],
      morningStepNames: ['Cleanser'],
      rebooking: [{ service: 'Brows', lastVisit: '2026-12-01', everyDays: 28 }],
    });
    expect(all.map((i) => i.id)).toEqual(['on_track', 'missed_step', 'rebook', 'spf']);
    expect(JSON.stringify(all)).not.toMatch(/\bUV\b/i);
  });

  it('says the routine is on track from half the steps done', () => {
    const r = todaysInsights({
      ...base,
      todaySteps: [step('A', true), step('B', true), step('C', true), step('D', false)],
    });
    expect(r[0]).toMatchObject({
      id: 'on_track',
      title: 'Your routine is on track',
      detail: '3 of 4 steps done today',
    });
    expect(
      ids({ todaySteps: [step('A', true), step('B', false), step('C', false)] }),
    ).not.toContain('on_track');
    expect(todaysInsights({ ...base, todaySteps: [step('A', true)] })[0]?.title).toBe(
      'Every step done today',
    );
  });

  it('names one missed step, or counts several', () => {
    expect(todaysInsights({ ...base, missedYesterday: ['Night serum'] })[0]).toMatchObject({
      title: 'Night serum was missed yesterday',
    });
    expect(
      todaysInsights({ ...base, missedYesterday: ['Night serum', 'Moisturiser', 'Balm'] })[0],
    ).toMatchObject({
      title: '3 steps were missed yesterday',
      detail: 'Night serum, Moisturiser and Balm',
    });
  });

  it('suggests a rebooking only near the usual interval', () => {
    const rebook = (lastVisit: string) =>
      todaysInsights({
        ...base,
        rebooking: [{ service: 'Brow shaping', lastVisit, everyDays: 28 }],
      });
    // 25 days ago: 3 left, within notice.
    expect(rebook('2026-12-05')[0]).toMatchObject({
      id: 'rebook',
      title: 'Time to rebook brow shaping',
      detail: `Due in ${REBOOK_NOTICE_DAYS} days. Last visit 5 December`,
    });
    expect(rebook('2026-12-02')[0]?.detail).toMatch(/^Due today/);
    expect(rebook('2026-11-20')[0]?.detail).toMatch(/^Overdue/);
    // 10 days ago: not yet.
    expect(rebook('2026-12-20')).toEqual([]);
  });

  it('reminds about SPF only when the morning routine has none', () => {
    expect(ids({ morningStepNames: ['Cleanser', 'Moisturiser'] })).toEqual(['spf']);
    expect(ids({ morningStepNames: ['Cleanser', 'Gel SPF 30+'] })).toEqual([]);
    expect(ids({ morningStepNames: ['Mineral sunscreen'] })).toEqual([]);
  });
});
