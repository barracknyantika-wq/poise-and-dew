import { describe, expect, it } from 'vitest';
import { PlannerProblem } from './errors';
import { createWriteQueue, type PlannerOp } from './queue';

function memory() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k: string) => data.get(k) ?? null,
    setItem: async (k: string, v: string) => void data.set(k, v),
  };
}

const tick = (stepId: string): PlannerOp => ({
  kind: 'tick',
  completion: { stepId, date: '2027-01-02' },
});

describe('the offline write queue', () => {
  it('replays oldest first', async () => {
    const seen: string[] = [];
    const q = createWriteQueue({
      store: memory(),
      key: 'q',
      run: async (op) => void seen.push(op.kind === 'tick' ? op.completion.stepId : op.kind),
    });
    await q.enqueue(tick('a'));
    await q.enqueue(tick('b'));
    await q.enqueue({ kind: 'deleteVisit', id: 'v' });
    const result = await q.flush();
    expect(seen).toEqual(['a', 'b', 'deleteVisit']);
    expect(result).toMatchObject({ sent: 3, offline: false });
    expect(q.pending()).toEqual([]);
  });

  it('stops when offline and keeps everything for later, across a restart', async () => {
    const store = memory();
    let online = false;
    const seen: string[] = [];
    const run = async (op: PlannerOp) => {
      if (!online) throw new TypeError('Failed to fetch');
      seen.push(op.kind === 'tick' ? op.completion.stepId : op.kind);
    };
    const first = createWriteQueue({ store, key: 'q', run });
    await first.enqueue(tick('a'));
    await first.enqueue(tick('b'));
    expect(await first.flush()).toMatchObject({ sent: 0, offline: true });
    expect(first.pending()).toHaveLength(2);

    // The app restarts: a new queue reads what was saved.
    online = true;
    const second = createWriteQueue({ store, key: 'q', run });
    expect(await second.load()).toHaveLength(2);
    expect(await second.flush()).toMatchObject({ sent: 2, offline: false });
    expect(seen).toEqual(['a', 'b']);
    expect(JSON.parse(store.data.get('q')!)).toEqual([]);
  });

  it('drops a write the server refuses, reports it, and carries on', async () => {
    const seen: string[] = [];
    const q = createWriteQueue({
      store: memory(),
      key: 'q',
      run: async (op) => {
        if (op.kind === 'upsertVisit')
          throw { code: 'PD002', message: 'Your plan allows 4 visits a month. Upgrade for more.' };
        seen.push(op.kind);
      },
    });
    await q.enqueue({
      kind: 'upsertVisit',
      visit: {
        id: 'v',
        service: 'Nails',
        venueName: null,
        venueArea: null,
        startsAt: '2027-01-10T07:00:00.000Z',
        notes: null,
        status: 'scheduled',
        reminderOffsets: [60],
      },
    });
    await q.enqueue(tick('a'));
    const result = await q.flush();
    expect(seen).toEqual(['tick']);
    expect(result.dropped).toHaveLength(1);
    expect(result.dropped[0]!.problem).toBeInstanceOf(PlannerProblem);
    expect(result.dropped[0]!.problem.message).toBe(
      'Your plan allows 4 visits a month. Upgrade for more.',
    );
  });

  it('runs one replay at a time', async () => {
    let calls = 0;
    const q = createWriteQueue({
      store: memory(),
      key: 'q',
      run: async () => {
        calls++;
        await new Promise((r) => setTimeout(r, 5));
      },
    });
    await q.enqueue(tick('a'));
    await Promise.all([q.flush(), q.flush()]);
    expect(calls).toBe(1);
  });

  it('two quick taps before the saved queue is read are both kept, in order', async () => {
    const store = memory();
    store.data.set('q', JSON.stringify([{ id: 'old', op: tick('saved'), queuedAt: 'x' }]));
    const q = createWriteQueue({ store, key: 'q', run: async () => undefined });
    await Promise.all([q.enqueue(tick('a')), q.enqueue(tick('b'))]);
    expect(
      q.pending().map((i) => (i.op.kind === 'tick' ? i.op.completion.stepId : i.op.kind)),
    ).toEqual(['saved', 'a', 'b']);
  });
});
