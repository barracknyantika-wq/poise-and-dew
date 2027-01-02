import { describe, expect, it } from 'vitest';
import type { PoiseClient } from '../supabase';
import { PlannerProblem } from './errors';
import { createPlannerRepo } from './repo';
import type { Step } from './types';

type Call = { table: string; method: string; args: unknown[] };

/** A stand-in for the Supabase client: records every call, answers per table. */
function fakeClient(answers: Record<string, { data?: unknown; error?: unknown }> = {}) {
  const calls: Call[] = [];
  const from = (table: string) => {
    const builder: Record<string, unknown> = {};
    const record =
      (method: string) =>
      (...args: unknown[]) => {
        calls.push({ table, method, args });
        return builder;
      };
    for (const m of ['select', 'eq', 'gte', 'order', 'limit', 'maybeSingle', 'upsert', 'delete'])
      builder[m] = record(m);
    builder.then = (resolve: (v: unknown) => void) => {
      const a = answers[table] ?? {};
      resolve({ data: a.data ?? [], error: a.error ?? null });
    };
    return builder;
  };
  return { client: { from } as unknown as PoiseClient, calls };
}

const step: Step = {
  id: 's1',
  routineId: 'r1',
  part: 'evening',
  name: 'Night serum',
  detail: 'Niacinamide',
  area: 'skin',
  reminderTime: '21:00',
  cadence: 'weekdays',
  weekdays: [1, 3],
  startDate: '2027-01-02',
  active: true,
  sortOrder: 2,
  suggestionId: null,
};

describe('planner repository', () => {
  it('a tick is idempotent: upsert on step and day, duplicates ignored', async () => {
    const { client, calls } = fakeClient();
    await createPlannerRepo(client).tick({ stepId: 's1', date: '2027-01-02' });
    expect(calls).toEqual([
      {
        table: 'routine_logs',
        method: 'upsert',
        args: [
          { step_id: 's1', log_date: '2027-01-02' },
          { onConflict: 'step_id,log_date', ignoreDuplicates: true },
        ],
      },
    ]);
  });

  it('untick deletes only that step on that day', async () => {
    const { client, calls } = fakeClient();
    await createPlannerRepo(client).untick({ stepId: 's1', date: '2027-01-02' });
    expect(calls.map((c) => [c.method, ...c.args])).toEqual([
      ['delete'],
      ['eq', 'step_id', 's1'],
      ['eq', 'log_date', '2027-01-02'],
    ]);
  });

  it('writes a step with the id made on the phone (last write wins per row)', async () => {
    const { client, calls } = fakeClient();
    await createPlannerRepo(client).upsertStep(step);
    expect(calls[0]).toEqual({
      table: 'routine_steps',
      method: 'upsert',
      args: [
        {
          id: 's1',
          routine_id: 'r1',
          name: 'Night serum',
          detail: 'Niacinamide',
          area: 'skin',
          reminder_time: '21:00',
          cadence: 'weekdays',
          weekdays: [1, 3],
          start_date: '2027-01-02',
          active: true,
          sort_order: 2,
          suggestion_id: null,
        },
      ],
    });
  });

  it('saves a visit with venue, area, notes and reminder choices', async () => {
    const { client, calls } = fakeClient();
    await createPlannerRepo(client).upsertVisit({
      id: 'v1',
      service: 'Silk press',
      venueName: 'Maison Texture',
      venueArea: 'Westlands',
      startsAt: '2027-01-10T07:00:00.000Z',
      notes: 'Bring my own oil',
      status: 'scheduled',
      reminderOffsets: [1440],
    });
    expect(calls[0]!.args[0]).toEqual({
      id: 'v1',
      service: 'Silk press',
      venue_name: 'Maison Texture',
      venue_area: 'Westlands',
      starts_at: '2027-01-10T07:00:00.000Z',
      notes: 'Bring my own oil',
      status: 'scheduled',
      reminder_offsets: [1440],
    });
  });

  it('turns a plan limit refusal into the server wording', async () => {
    const { client } = fakeClient({
      visits: {
        error: { code: 'PD002', message: 'Your plan allows 4 visits a month. Upgrade for more.' },
      },
    });
    const err = await createPlannerRepo(client)
      .deleteVisit('v1')
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(PlannerProblem);
    expect((err as PlannerProblem).message).toBe(
      'Your plan allows 4 visits a month. Upgrade for more.',
    );
  });

  it('loads everything and maps the rows', async () => {
    const { client, calls } = fakeClient({
      profiles: { data: { timezone: 'Africa/Nairobi' } },
      routine_steps: {
        data: [
          {
            ...{ id: 's1', routine_id: 'r1', name: 'Night serum', detail: null, area: 'skin' },
            ...{ reminder_time: '21:00:00', cadence: 'daily', weekdays: [], active: true },
            ...{ start_date: '2027-01-01', sort_order: 0, suggestion_id: null },
            routines: { part: 'evening' },
          },
        ],
      },
      routine_logs: { data: [{ step_id: 's1', log_date: '2027-01-02' }] },
      visits: {
        data: [
          {
            ...{ id: 'v1', service: 'Nails', venue_name: null, venue_area: null },
            ...{ starts_at: '2027-01-10T10:00:00+03:00', notes: null, status: 'scheduled' },
            reminder_offsets: [60],
          },
        ],
      },
    });
    const snap = await createPlannerRepo(client).loadAll({
      memberId: 'm1',
      completionsSince: '2026-11-03',
      visitsSince: '2026-10-04T00:00:00.000Z',
      now: '2027-01-02T08:00:00.000Z',
    });
    expect(snap.timezone).toBe('Africa/Nairobi');
    expect(snap.steps[0]).toMatchObject({ part: 'evening', reminderTime: '21:00' });
    expect(snap.completions).toEqual([{ stepId: 's1', date: '2027-01-02' }]);
    expect(snap.visits[0]!.startsAt).toBe('2027-01-10T07:00:00.000Z');
    // Only active steps and content, logs since the window start, her own profile.
    expect(calls).toContainEqual({ table: 'routine_steps', method: 'eq', args: ['active', true] });
    expect(calls).toContainEqual({
      table: 'routine_logs',
      method: 'gte',
      args: ['log_date', '2026-11-03'],
    });
    expect(calls).toContainEqual({ table: 'profiles', method: 'eq', args: ['id', 'm1'] });
    expect(calls).toContainEqual({
      table: 'catalogue_products',
      method: 'eq',
      args: ['active', true],
    });
  });
});
