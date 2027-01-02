// The planner in memory (task 1.13), for the capture build and tests. Seeded from the sample
// data the screens used before Phase 3, relative to `now`, so screenshots and tests keep their
// meaning: Amara's 9 steps, a 60 day tick history, her recent visits and the Draft content.
import {
  EMPTY_SNAPSHOT,
  addDays,
  dayKey,
  isDueOn,
  zonedToUtc,
  type PlannerRepo,
  type PlannerSnapshot,
  type Step,
  type UpcomingReminder,
  type Visit,
} from '@poise/shared';
import { SAMPLE_INITIAL_DONE, SAMPLE_STEPS } from '../sample/data';
import { SEED_CATALOGUE, SEED_INTERVALS, SEED_TIPS } from './seedContent';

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

export type PlannerPreset = 'ready' | 'empty' | 'loading' | 'error';

const TZ = 'Africa/Nairobi';
const WEEKLY: Record<string, number> = { Saturdays: 6, Wednesdays: 3, Sundays: 0 };

/** "7:05 AM" -> "07:05". */
function to24(label: string): string | null {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(label.trim());
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3]!.toUpperCase() === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

export function sampleSteps(today: string): Step[] {
  return SAMPLE_STEPS.map((s, i) => ({
    id: s.id,
    routineId: `r-${s.part}`,
    part: s.part,
    name: s.name,
    detail: s.detail,
    area: s.area ?? 'other',
    reminderTime: to24(s.time),
    cadence: s.part === 'weekly' ? 'weekdays' : 'daily',
    weekdays: s.part === 'weekly' ? [WEEKLY[s.detail] ?? 6] : [],
    startDate: addDays(today, -90),
    active: true,
    sortOrder: i,
    suggestionId: null,
  }));
}

function visit(
  id: string,
  service: string,
  venue: string,
  date: string,
  time: string,
  status: Visit['status'],
): Visit {
  return {
    id,
    service,
    venueName: venue,
    venueArea: null,
    startsAt: zonedToUtc(date, time, TZ).toISOString(),
    notes: null,
    status,
    reminderOffsets: [1440, 60],
  };
}

/** Amara's planner on the day `now` falls on. `ticks` overrides how many morning steps are done. */
export function sampleSnapshot(now: Date, ticks: number | null = null): PlannerSnapshot {
  const today = dayKey(now, TZ);
  const steps = sampleSteps(today);
  const completions: PlannerSnapshot['completions'] = [];
  for (let offset = 1; offset < 60; offset++) {
    const date = addDays(today, -offset);
    steps
      .filter((s) => isDueOn(s, date))
      .forEach((s, i) => {
        if (pastDone(offset, i)) completions.push({ stepId: s.id, date });
      });
  }
  const morning = steps.filter((s) => s.part === 'morning');
  const doneToday =
    ticks === null
      ? steps.filter((s) => SAMPLE_INITIAL_DONE[s.id])
      : morning.slice(0, Math.max(0, ticks));
  for (const s of doneToday) completions.push({ stepId: s.id, date: today });

  const visits = [
    visit('v5', 'Hydrafacial', 'Serein Skin Studio', addDays(today, -45), '12:00', 'completed'),
    visit('v6', 'Silk press', 'Crown and Coil', addDays(today, -51), '10:00', 'completed'),
    visit('v4', 'Pedicure', 'Lacquer Lounge', addDays(today, -40), '15:00', 'cancelled'),
    visit('v3', 'Brow shaping', 'Serein Skin Studio', addDays(today, -25), '11:30', 'completed'),
    visit('v2', 'Gel manicure', 'Lacquer Lounge', addDays(today, -18), '16:00', 'completed'),
    visit('v1', 'Silk press', 'Crown and Coil', addDays(today, -9), '10:00', 'completed'),
    visit('v0', 'Hydrafacial', 'Serein Skin Studio', today, '14:30', 'scheduled'),
    visit(
      'v7',
      'Silk press and trim',
      'Maison Texture Atelier',
      addDays(today, 6),
      '10:00',
      'scheduled',
    ),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  visits.find((v) => v.id === 'v0')!.notes = 'Deep cleanse, hydration and LED';

  return {
    ...EMPTY_SNAPSHOT,
    timezone: TZ,
    routines: (['morning', 'evening', 'weekly'] as const).map((part, i) => ({
      id: `r-${part}`,
      part,
      name: `${part.charAt(0).toUpperCase()}${part.slice(1)} routine`,
      sortOrder: i,
    })),
    steps,
    completions,
    visits,
    tips: SEED_TIPS,
    catalogue: SEED_CATALOGUE,
    intervals: SEED_INTERVALS,
    reminders: remindersFor(visits, steps, now),
    fetchedAt: now.toISOString(),
  };
}

/** What the server's reminder triggers would have written: visits, and 7 days of steps. */
function remindersFor(visits: Visit[], steps: Step[], now: Date): UpcomingReminder[] {
  const today = dayKey(now, TZ);
  const visitRows = visits
    .filter((v) => v.status === 'scheduled')
    .flatMap((v) =>
      v.reminderOffsets.map((off) => ({
        id: `rem-${v.id}-${off}`,
        targetType: 'visit' as const,
        targetId: v.id,
        fireAt: new Date(new Date(v.startsAt).getTime() - off * 60_000).toISOString(),
      })),
    );
  const stepRows = steps.flatMap((s) =>
    s.reminderTime
      ? Array.from({ length: 7 }, (_, i) => addDays(today, i))
          .filter((date) => isDueOn(s, date))
          .map((date) => ({
            id: `rem-${s.id}-${date}`,
            targetType: 'routine_step' as const,
            targetId: s.id,
            fireAt: zonedToUtc(date, s.reminderTime!, TZ).toISOString(),
          }))
      : [],
  );
  return [...visitRows, ...stepRows]
    .filter((r) => r.fireAt >= now.toISOString())
    .sort((a, b) => a.fireAt.localeCompare(b.fireAt))
    .slice(0, 20);
}

export interface FakePlannerApi extends PlannerRepo {
  state: PlannerSnapshot;
  /** When true every call fails as if the phone were offline. */
  offline: boolean;
  /** Plan limits the fake enforces like the server (null = unlimited). */
  maxSteps: number | null;
  maxVisitsPerMonth: number | null;
  /** How many times loadAll was called. */
  loads: number;
  /** Writes that reached the "server", in order. */
  writes: string[];
  preset: PlannerPreset;
}

export function createFakePlannerApi({
  now = new Date(),
  preset = 'ready',
  ticks = null,
  maxSteps = null,
  maxVisitsPerMonth = null,
}: {
  now?: Date;
  preset?: PlannerPreset;
  ticks?: number | null;
  maxSteps?: number | null;
  maxVisitsPerMonth?: number | null;
} = {}): FakePlannerApi {
  const seeded = sampleSnapshot(now, ticks);
  const initial: PlannerSnapshot =
    preset === 'empty'
      ? {
          ...EMPTY_SNAPSHOT,
          timezone: TZ,
          tips: SEED_TIPS,
          catalogue: SEED_CATALOGUE,
          intervals: SEED_INTERVALS,
          fetchedAt: now.toISOString(),
        }
      : seeded;

  const gate = () => {
    if (api.offline) throw new TypeError('Failed to fetch');
  };
  const monthOf = (iso: string) => dayKey(new Date(iso), TZ).slice(0, 7);

  const api: FakePlannerApi = {
    state: initial,
    offline: false,
    maxSteps,
    maxVisitsPerMonth,
    loads: 0,
    writes: [],
    preset,
    async loadAll() {
      api.loads++;
      if (api.preset === 'loading') return new Promise<never>(() => undefined);
      gate();
      if (api.preset === 'error') throw { code: 'XX000', message: 'boom' };
      return structuredClone(api.state);
    },
    async upsertRoutine(r) {
      gate();
      api.writes.push(`routine ${r.part}`);
      api.state = {
        ...api.state,
        routines: [...api.state.routines.filter((x) => x.id !== r.id), r],
      };
    },
    async upsertStep(s) {
      gate();
      const existing = api.state.steps.find((x) => x.id === s.id);
      const activeOthers = api.state.steps.filter((x) => x.active && x.id !== s.id).length;
      if (s.active && !existing?.active && api.maxSteps !== null && activeOthers >= api.maxSteps) {
        throw {
          code: 'PD001',
          message: `Your plan allows ${api.maxSteps} routine steps. Upgrade for more.`,
        };
      }
      api.writes.push(`step ${s.name}`);
      const steps = existing
        ? api.state.steps.map((x) => (x.id === s.id ? s : x))
        : [...api.state.steps, s];
      api.state = { ...api.state, steps: steps.filter((x) => x.active) };
    },
    async deleteStep(id) {
      gate();
      api.writes.push(`delete step ${id}`);
      api.state = {
        ...api.state,
        steps: api.state.steps.filter((x) => x.id !== id),
        completions: api.state.completions.filter((c) => c.stepId !== id),
      };
    },
    async tick(c) {
      gate();
      api.writes.push(`tick ${c.stepId} ${c.date}`);
      if (!api.state.completions.some((x) => x.stepId === c.stepId && x.date === c.date))
        api.state = { ...api.state, completions: [...api.state.completions, c] };
    },
    async untick(c) {
      gate();
      api.writes.push(`untick ${c.stepId} ${c.date}`);
      api.state = {
        ...api.state,
        completions: api.state.completions.filter(
          (x) => !(x.stepId === c.stepId && x.date === c.date),
        ),
      };
    },
    async upsertVisit(v) {
      gate();
      if (v.status !== 'cancelled' && api.maxVisitsPerMonth !== null) {
        const inMonth = api.state.visits.filter(
          (x) =>
            x.id !== v.id &&
            x.status !== 'cancelled' &&
            monthOf(x.startsAt) === monthOf(v.startsAt),
        ).length;
        if (inMonth >= api.maxVisitsPerMonth) {
          throw {
            code: 'PD002',
            message: `Your plan allows ${api.maxVisitsPerMonth} visits a month. Upgrade for more.`,
          };
        }
      }
      api.writes.push(`visit ${v.service}`);
      api.state = {
        ...api.state,
        visits: [...api.state.visits.filter((x) => x.id !== v.id), v].sort((a, b) =>
          a.startsAt.localeCompare(b.startsAt),
        ),
      };
      api.state = { ...api.state, reminders: remindersFor(api.state.visits, api.state.steps, now) };
    },
    async deleteVisit(id) {
      gate();
      api.writes.push(`delete visit ${id}`);
      api.state = { ...api.state, visits: api.state.visits.filter((x) => x.id !== id) };
      api.state = { ...api.state, reminders: remindersFor(api.state.visits, api.state.steps, now) };
    },
    async saveProduct(p) {
      gate();
      api.writes.push(`product ${p.catalogueProductId}`);
      if (!api.state.products.some((x) => x.catalogueProductId === p.catalogueProductId))
        api.state = { ...api.state, products: [...api.state.products, p] };
    },
    async dismiss(d) {
      gate();
      api.writes.push(`dismiss ${d.itemType} ${d.itemId}`);
      if (!api.state.dismissals.some((x) => x.itemType === d.itemType && x.itemId === d.itemId))
        api.state = {
          ...api.state,
          dismissals: [...api.state.dismissals, { ...d, dismissedAt: now.toISOString() }],
        };
    },
  };
  return api;
}
