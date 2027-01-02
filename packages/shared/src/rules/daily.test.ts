import { describe, expect, it } from 'vitest';
import type { CatalogueProduct, Step, Tip, Visit } from '../planner/types';
import {
  dailyInsights,
  dailyProducts,
  dailyTip,
  dueVisits,
  plannerFacts,
  serviceKind,
  type DailyInsightInput,
  type PlannerFacts,
} from './daily';

const TODAY = '2027-01-20';
const dateOf = (iso: string) => iso.slice(0, 10);

const visit = (
  id: string,
  service: string,
  date: string,
  status: Visit['status'] = 'scheduled',
): Visit => ({
  id,
  service,
  venueName: null,
  venueArea: null,
  startsAt: `${date}T07:00:00.000Z`,
  notes: null,
  status,
  reminderOffsets: [],
});
const INTERVALS = [
  { serviceType: 'hair', label: 'Hair', intervalDays: 42 },
  { serviceType: 'nails', label: 'Nails', intervalDays: 21 },
];
const tip = (id: string, category: Tip['category']): Tip => ({
  id,
  category,
  title: `Tip ${id}`,
  body: 'Body',
  minPlan: 'essential',
});
const TIPS = [
  tip('skin-a', 'skin'),
  tip('skin-b', 'skin'),
  tip('hair-a', 'hair'),
  tip('nails-a', 'nails'),
  tip('routine-a', 'routine'),
  tip('general-a', 'general'),
];
const NO_FACTS: PlannerFacts = { streak: 0, brokenStreak: 0, skipped: [] };
const SURVEY = { skinType: 'combination', hairType: '4c', nailType: 'enhanced' };

const input = (over: Partial<DailyInsightInput> = {}): DailyInsightInput => ({
  today: TODAY,
  facts: NO_FACTS,
  due: [],
  survey: SURVEY,
  tips: TIPS,
  dismissed: new Set(),
  ...over,
});

describe('serviceKind', () => {
  it('reads the kind from the service name', () => {
    expect(serviceKind('Silk press and trim')).toBe('hair');
    expect(serviceKind('Knotless braids')).toBe('hair');
    expect(serviceKind('Gel refill')).toBe('nails');
    expect(serviceKind('Hydrafacial')).toBe('skin');
    expect(serviceKind('Brow shaping')).toBe('brows');
    expect(serviceKind('Massage')).toBe('other');
  });
});

describe('dueVisits', () => {
  it('hair every 6 weeks and nails every 3: due within 3 days or overdue', () => {
    const due = dueVisits(
      [visit('h', 'Silk press', '2026-12-10', 'completed'), visit('n', 'Gel nails', '2026-12-28')],
      INTERVALS,
      TODAY,
      dateOf,
    );
    // Hair: 41 days ago, 1 day left. Nails: 23 days ago, 2 days overdue. Most urgent first.
    expect(due.map((d) => [d.kind, d.daysLeft])).toEqual([
      ['nails', -2],
      ['hair', 1],
    ]);
  });

  it('not due yet, already booked, or only cancelled: nothing', () => {
    expect(dueVisits([visit('h', 'Silk press', '2027-01-01')], INTERVALS, TODAY, dateOf)).toEqual(
      [],
    );
    expect(
      dueVisits(
        [visit('n', 'Gel nails', '2026-12-20'), visit('n2', 'Gel nails', '2027-01-25')],
        INTERVALS,
        TODAY,
        dateOf,
      ),
    ).toEqual([]);
    expect(
      dueVisits([visit('n', 'Gel nails', '2026-12-01', 'cancelled')], INTERVALS, TODAY, dateOf),
    ).toEqual([]);
  });
});

describe('plannerFacts', () => {
  const step = (id: string, name: string): Step => ({
    id,
    routineId: 'r',
    part: 'morning',
    name,
    detail: null,
    area: 'skin',
    reminderTime: null,
    cadence: 'daily',
    weekdays: [],
    startDate: '2026-12-01',
    active: true,
    sortOrder: 0,
    suggestionId: null,
  });

  it('finds a streak that broke yesterday and the most skipped step', () => {
    const steps = [step('a', 'Cleanser'), step('b', 'SPF')];
    const completions: { stepId: string; date: string }[] = [];
    // 5 full days (the 14th to the 18th), then yesterday (19th) only the cleanser.
    for (let d = 14; d <= 18; d++) {
      completions.push(
        { stepId: 'a', date: `2027-01-${d}` },
        { stepId: 'b', date: `2027-01-${d}` },
      );
    }
    completions.push({ stepId: 'a', date: '2027-01-19' });
    // 13th: nothing, so SPF is skipped on the 13th and the 19th.
    const facts = plannerFacts(steps, completions, TODAY);
    expect(facts.streak).toBe(0);
    expect(facts.brokenStreak).toBe(5);
    expect(facts.skipped).toEqual([{ stepId: 'b', name: 'SPF', count: 2 }]);
  });
});

describe('dailyInsights', () => {
  it('orders by priority: due visit, broken streak, skipped step, then a tip; at most 3', () => {
    const out = dailyInsights(
      input({
        facts: { streak: 0, brokenStreak: 5, skipped: [{ stepId: 'b', name: 'SPF', count: 3 }] },
        due: [{ kind: 'hair', service: 'Silk press', lastDate: '2026-12-10', daysLeft: 1 }],
      }),
    );
    expect(out.map((i) => i.kind)).toEqual(['rebook', 'streak', 'skipped']);
    expect(out[0]!.detail).toBe('Due tomorrow. Last visit 10 December');
  });

  it('with no facts, a tip fills in', () => {
    const out = dailyInsights(input());
    expect(out).toHaveLength(1);
    expect(out[0]!.kind).toBe('tip');
  });

  it('a true fact stays the next day, with its id for that day', () => {
    const due = [{ kind: 'nails' as const, service: 'Gel', lastDate: '2026-12-28', daysLeft: -2 }];
    const today = dailyInsights(input({ due }))[0]!;
    const tomorrow = dailyInsights(input({ due, today: '2027-01-21' }))[0]!;
    expect([today.kind, tomorrow.kind]).toEqual(['rebook', 'rebook']);
    expect(today.id).not.toBe(tomorrow.id);
  });

  it('a dismissed insight goes for the day; a dismissed tip goes for good', () => {
    const due = [{ kind: 'nails' as const, service: 'Gel', lastDate: '2026-12-28', daysLeft: -2 }];
    const shown = dailyInsights(input({ due }));
    const dismissed = new Set(shown.map((i) => i.id));
    const after = dailyInsights(input({ due, dismissed }));
    expect(after.some((i) => i.kind === 'rebook')).toBe(false);
    const tipId = shown.find((i) => i.kind === 'tip')!.tipId!;
    expect(dailyTip(TIPS, SURVEY, '2027-01-21', dismissed)?.id).not.toBe(tipId);
  });
});

describe('dailyTip', () => {
  it('never the same tip two days in a row, and rotates over days', () => {
    let yesterday: string | null = null;
    const seen = new Set<string>();
    for (let d = 1; d <= 10; d++) {
      const day = `2027-02-${String(d).padStart(2, '0')}`;
      const t: Tip = dailyTip(TIPS, SURVEY, day, new Set(), yesterday)!;
      expect(t.id).not.toBe(yesterday);
      seen.add(t.id);
      yesterday = t.id;
    }
    expect(seen.size).toBeGreaterThan(2);
  });

  it('an empty survey gets routine and general tips only', () => {
    for (let d = 1; d <= 6; d++) {
      const t = dailyTip(TIPS, null, `2027-02-0${d}`, new Set())!;
      expect(['routine', 'general']).toContain(t.category);
    }
  });

  it('no tips left: nothing, never an error', () => {
    expect(dailyTip([], SURVEY, TODAY, new Set())).toBeNull();
  });
});

describe('dailyProducts', () => {
  const product = (id: string, over: Partial<CatalogueProduct> = {}): CatalogueProduct => ({
    id,
    name: id,
    category: 'skin',
    skinTypes: [],
    hairTypes: [],
    goals: [],
    imagePath: 'serum',
    sortOrder: 0,
    ...over,
  });
  const CATALOGUE = [
    product('combo-1', { skinTypes: ['combination'] }),
    product('combo-2', { skinTypes: ['combination'], imagePath: 'cream' }),
    product('combo-3', { skinTypes: ['combination', 'oily'] }),
    product('dry-only', { skinTypes: ['dry'] }),
    product('coily', { category: 'hair', hairTypes: ['coily'] }),
    product('straight', { category: 'hair', hairTypes: ['straight'] }),
  ];
  const base = {
    memberId: 'member-1',
    today: TODAY,
    survey: SURVEY,
    catalogue: CATALOGUE,
    dismissed: new Set<string>(),
    saved: new Set<string>(),
  };

  it('fits her answers: never a product for another skin or hair type', () => {
    const ids = dailyProducts(base).map((p) => p.id);
    expect(ids).toHaveLength(2);
    expect(ids).not.toContain('dry-only');
    expect(ids).not.toContain('straight');
  });

  it('is the same all day for the same member', () => {
    expect(dailyProducts(base)).toEqual(dailyProducts(base));
  });

  it('never repeats yesterday while others fit', () => {
    const first = dailyProducts(base).map((p) => p.id);
    const next = dailyProducts({ ...base, today: '2027-01-21', yesterdayIds: first }).map(
      (p) => p.id,
    );
    expect(next.some((id) => first.includes(id))).toBe(false);
  });

  it('leaves out dismissed and saved products', () => {
    const out = dailyProducts({
      ...base,
      dismissed: new Set(['combo-1', 'combo-2']),
      saved: new Set(['combo-3']),
    }).map((p) => p.id);
    expect(out).toEqual(['coily']);
  });

  it('an empty survey recommends nothing', () => {
    expect(dailyProducts({ ...base, survey: null })).toEqual([]);
  });

  it('the plus adds a step in the right part and area', () => {
    const out = dailyProducts({
      ...base,
      catalogue: [product('night', { skinTypes: ['combination'], imagePath: 'cream' })],
    });
    expect(out[0]!.step).toMatchObject({ part: 'evening', area: 'skin' });
    expect(out[0]!.reason).toBe('For combination skin');
  });
});
