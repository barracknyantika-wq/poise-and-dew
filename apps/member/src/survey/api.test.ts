import type { PoiseClient } from '@poise/shared';
import { EMPTY_ANSWERS, createSupabaseSurveyApi, toSurveyProblem } from './api';

type Call = { table: string; op: 'insert' | 'upsert' | 'update'; payload: unknown; opts?: unknown };

/** A tiny stand-in for the Supabase query builder: reads return `rows[table]`, writes are recorded. */
function mockClient(rows: Record<string, unknown> = {}, failOn?: string) {
  const calls: Call[] = [];
  const reads: string[] = [];
  const ok = (table: string) =>
    Promise.resolve(
      failOn === table ? { data: null, error: { code: 'XX000' } } : { data: null, error: null },
    );
  const from = (table: string) => {
    const q: Record<string, unknown> = {};
    const chain = () => q;
    Object.assign(q, {
      select: chain,
      eq: chain,
      order: chain,
      limit: chain,
      maybeSingle: () => {
        reads.push(table);
        return Promise.resolve({ data: rows[table] ?? null, error: null });
      },
      insert: (payload: unknown) => {
        calls.push({ table, op: 'insert', payload });
        return ok(table);
      },
      upsert: (payload: unknown, opts: unknown) => {
        calls.push({ table, op: 'upsert', payload, opts });
        return ok(table);
      },
      update: (payload: unknown) => {
        calls.push({ table, op: 'update', payload });
        return { eq: () => ok(table) };
      },
    });
    return q;
  };
  const client = {
    from,
    auth: { getSession: async () => ({ data: { session: { user: { id: 'member-1' } } } }) },
  } as unknown as PoiseClient;
  return { client, calls, reads };
}

const ANSWERS = {
  ...EMPTY_ANSWERS,
  displayName: ' Wanjiru ',
  skinType: 'dry',
  goals: ['calendar'],
};

describe('SurveyApi over Supabase', () => {
  it('saves survey answers and marks the survey done, with no health row when health is null', async () => {
    const { client, calls } = mockClient();
    await createSupabaseSurveyApi(client).save(ANSWERS, null);
    expect(calls.map((c) => `${c.op} ${c.table}`)).toEqual([
      'upsert survey_answers',
      'update profiles',
    ]);
    expect(calls[0]!.payload).toMatchObject({
      member_id: 'member-1',
      skin_type: 'dry',
      hair_type: null,
      goals: ['calendar'],
    });
    expect(calls[0]!.opts).toEqual({ onConflict: 'member_id' });
    expect(calls[1]!.payload).toMatchObject({ display_name: 'Wanjiru' });
    expect((calls[1]!.payload as { survey_completed_at: string }).survey_completed_at).toBeTruthy();
  });

  it('writes health answers only when given (after consent), trimmed to the table limits', async () => {
    const { client, calls } = mockClient();
    const conditions = Array.from({ length: 14 }, (_, i) => `c${i}`);
    await createSupabaseSurveyApi(client).save(ANSWERS, { conditions, note: ' x'.repeat(60) });
    const health = calls.find((c) => c.table === 'health_answers');
    expect(health?.op).toBe('upsert');
    const payload = health?.payload as { conditions: string[]; note: string };
    expect(payload.conditions).toHaveLength(12);
    expect(payload.note.length).toBeLessThanOrEqual(80);
  });

  it('keeps the profile name when she skipped the name step', async () => {
    const { client, calls } = mockClient();
    await createSupabaseSurveyApi(client).save({ ...ANSWERS, displayName: null }, null);
    expect(calls.at(-1)!.payload).not.toHaveProperty('display_name');
  });

  it.each([true, false])('records the health consent choice (granted = %s)', async (granted) => {
    const { client, calls } = mockClient();
    await createSupabaseSurveyApi(client).saveHealthConsent(granted);
    expect(calls).toEqual([
      {
        table: 'consents',
        op: 'insert',
        payload: { kind: 'health_answers', granted, wording_version: 'health-v1' },
      },
    ]);
  });

  it('loads answers, and reads health answers only with a granted consent', async () => {
    const withoutConsent = mockClient({
      profiles: { display_name: 'Amara' },
      survey_answers: { skin_type: 'combination', hair_type: '4c', goals: ['consistency'] },
      consents: { granted: false },
    });
    const loaded = await createSupabaseSurveyApi(withoutConsent.client).load();
    expect(loaded.answers).toMatchObject({
      displayName: 'Amara',
      skinType: 'combination',
      hairType: '4c',
      nailType: null,
      goals: ['consistency'],
    });
    expect(loaded.healthConsent).toBe(false);
    expect(loaded.health).toBeNull();
    expect(withoutConsent.reads).not.toContain('health_answers');

    const withConsent = mockClient({
      consents: { granted: true },
      health_answers: { conditions: ['Fungal Nail Sensitivity'], note: null },
    });
    const again = await createSupabaseSurveyApi(withConsent.client).load();
    expect(again.health).toEqual({ conditions: ['Fungal Nail Sensitivity'], note: '' });
    expect(again.answers).toEqual(EMPTY_ANSWERS);
  });

  it('turns errors into calm problems', async () => {
    const { client } = mockClient({}, 'survey_answers');
    await expect(createSupabaseSurveyApi(client).save(ANSWERS, null)).rejects.toMatchObject({
      code: 'unknown',
    });
    expect(toSurveyProblem(new TypeError('Failed to fetch')).code).toBe('offline');
  });
});
