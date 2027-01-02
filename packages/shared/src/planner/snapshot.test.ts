import { describe, expect, it } from 'vitest';
import { applyOps } from './snapshot';
import { EMPTY_SNAPSHOT, type Step } from './types';

const step: Step = {
  id: 's1',
  routineId: 'r1',
  part: 'morning',
  name: 'Cleanser',
  detail: null,
  area: 'skin',
  reminderTime: null,
  cadence: 'daily',
  weekdays: [],
  startDate: '2027-01-01',
  active: true,
  sortOrder: 0,
  suggestionId: null,
};

describe('applyOps', () => {
  it('adds, edits and deletes a step, and its ticks go with it', () => {
    let s = applyOps(EMPTY_SNAPSHOT, [
      { kind: 'upsertStep', step },
      { kind: 'tick', completion: { stepId: 's1', date: '2027-01-02' } },
      { kind: 'tick', completion: { stepId: 's1', date: '2027-01-02' } },
    ]);
    expect(s.steps).toHaveLength(1);
    expect(s.completions).toHaveLength(1); // ticking twice is one tick
    s = applyOps(s, [{ kind: 'upsertStep', step: { ...step, name: 'Balm' } }]);
    expect(s.steps[0]!.name).toBe('Balm');
    s = applyOps(s, [{ kind: 'deleteStep', id: 's1' }]);
    expect(s.steps).toEqual([]);
    expect(s.completions).toEqual([]);
  });

  it('a paused step leaves the active list', () => {
    const s = applyOps(EMPTY_SNAPSHOT, [
      { kind: 'upsertStep', step },
      { kind: 'upsertStep', step: { ...step, active: false } },
    ]);
    expect(s.steps).toEqual([]);
  });

  it('keeps visits in time order and saves a product once', () => {
    const visit = (id: string, startsAt: string) => ({
      id,
      service: 'Hair',
      venueName: null,
      venueArea: null,
      startsAt,
      notes: null,
      status: 'scheduled' as const,
      reminderOffsets: [],
    });
    const product = {
      id: 'p1',
      catalogueProductId: 'cuticle-oil',
      name: 'Cuticle oil',
      category: 'nails' as const,
      addedAt: '2027-01-02T00:00:00Z',
    };
    const s = applyOps(EMPTY_SNAPSHOT, [
      { kind: 'upsertVisit', visit: visit('b', '2027-02-01T07:00:00.000Z') },
      { kind: 'upsertVisit', visit: visit('a', '2027-01-01T07:00:00.000Z') },
      { kind: 'saveProduct', product },
      { kind: 'saveProduct', product: { ...product, id: 'p2' } },
      { kind: 'dismiss', item: { itemType: 'product', itemId: 'x' } },
      { kind: 'dismiss', item: { itemType: 'product', itemId: 'x' } },
    ]);
    expect(s.visits.map((v) => v.id)).toEqual(['a', 'b']);
    expect(s.products).toHaveLength(1);
    expect(s.dismissals).toHaveLength(1);
  });
});
