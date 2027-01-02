// Applying writes to the cached planner (task 1.13): used for the optimistic update when she
// taps, and to lay still-queued writes over a fresh server read so nothing she did offline
// disappears from the screen.
import type { PlannerOp } from './queue';
import type { PlannerSnapshot } from './types';

const byStart = (a: { startsAt: string }, b: { startsAt: string }) =>
  a.startsAt.localeCompare(b.startsAt);

export function applyOp(s: PlannerSnapshot, op: PlannerOp): PlannerSnapshot {
  switch (op.kind) {
    case 'upsertRoutine':
      return {
        ...s,
        routines: [...s.routines.filter((r) => r.id !== op.routine.id), op.routine],
      };
    case 'upsertStep': {
      const others = s.steps.filter((x) => x.id !== op.step.id);
      const index = s.steps.findIndex((x) => x.id === op.step.id);
      if (!op.step.active) return { ...s, steps: others };
      const steps = [...s.steps];
      if (index >= 0) steps[index] = op.step;
      else steps.push(op.step);
      return { ...s, steps };
    }
    case 'deleteStep':
      return {
        ...s,
        steps: s.steps.filter((x) => x.id !== op.id),
        completions: s.completions.filter((c) => c.stepId !== op.id),
      };
    case 'tick':
      return s.completions.some(
        (c) => c.stepId === op.completion.stepId && c.date === op.completion.date,
      )
        ? s
        : { ...s, completions: [...s.completions, op.completion] };
    case 'untick':
      return {
        ...s,
        completions: s.completions.filter(
          (c) => !(c.stepId === op.completion.stepId && c.date === op.completion.date),
        ),
      };
    case 'upsertVisit':
      return {
        ...s,
        visits: [...s.visits.filter((v) => v.id !== op.visit.id), op.visit].sort(byStart),
      };
    case 'deleteVisit':
      return { ...s, visits: s.visits.filter((v) => v.id !== op.id) };
    case 'saveProduct':
      return s.products.some(
        (p) =>
          p.id === op.product.id ||
          (p.catalogueProductId !== null && p.catalogueProductId === op.product.catalogueProductId),
      )
        ? s
        : { ...s, products: [...s.products, op.product] };
    case 'dismiss':
      return s.dismissals.some(
        (d) => d.itemType === op.item.itemType && d.itemId === op.item.itemId,
      )
        ? s
        : {
            ...s,
            dismissals: [...s.dismissals, { ...op.item, dismissedAt: new Date().toISOString() }],
          };
  }
}

export const applyOps = (s: PlannerSnapshot, ops: PlannerOp[]): PlannerSnapshot =>
  ops.reduce(applyOp, s);
