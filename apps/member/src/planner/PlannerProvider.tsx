// Her planner for every screen (task 1.13). The server is the source of truth; the phone keeps
// the last read so the app opens at once and works offline.
//   1. the cached snapshot shows straight away;
//   2. a fresh read replaces it (with any still-queued writes laid on top) and is cached;
//   3. taps change the screen at once and go into the write queue, replayed oldest first when
//      the connection is there (on success, on "online", when the app comes back, every 30 s);
//   4. writes that can meet a plan limit (a new step, a visit) wait for the server when online,
//      so she sees the server's own words before anything appears. Offline they queue, and a
//      refusal at sync undoes them on screen with the same words.
import {
  EMPTY_SNAPSHOT,
  addDays,
  applyOp,
  applyOps,
  createWriteQueue,
  dayKey,
  toPlannerProblem,
  type Area,
  type Cadence,
  type Part,
  type PlannerOp,
  type PlannerRepo,
  type PlannerSnapshot,
  type Step,
  type Visit,
  type WriteQueue,
} from '@poise/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { KeyValueStore } from '../auth/storage';
import { newId } from './ids';

export type PlannerStatus = 'loading' | 'ready' | 'error';

export interface NewStep {
  name: string;
  part: Part;
  area?: Area;
  detail?: string | null;
  /** Local "HH:MM". */
  reminderTime?: string | null;
  cadence?: Cadence;
  weekdays?: number[];
  suggestionId?: string | null;
}

export interface NewProduct {
  catalogueProductId: string;
  name: string;
  category: 'skin' | 'hair' | 'nails' | 'body';
  step: NewStep;
}

/** The tip and products Today showed on a day (kept on the phone, so no repeat tomorrow). */
export interface DailyPicks {
  tipId: string | null;
  productIds: string[];
}

const NO_PICKS: DailyPicks = { tipId: null, productIds: [] };

export interface PlannerContextValue {
  status: PlannerStatus;
  snapshot: PlannerSnapshot;
  /** YYYY-MM-DD in her time zone. */
  today: string;
  timezone: string;
  /** Writes still waiting for a connection. */
  pending: number;
  /** A calm message after a queued write was refused (the server's words for plan limits). */
  notice: string | null;
  clearNotice(): void;
  retry(): void;
  toggle(stepId: string, next: boolean): void;
  /** Resolves to an error message, or null when the step was saved (or queued offline). */
  addStep(step: NewStep): Promise<string | null>;
  updateStep(step: Step): void;
  deleteStep(id: string): void;
  saveVisit(visit: Visit): Promise<string | null>;
  deleteVisit(id: string): void;
  saveProduct(product: NewProduct): Promise<string | null>;
  dismiss(itemType: 'insight' | 'product', itemId: string): void;
  memberId: string;
  /** What Today showed yesterday. */
  yesterdayPicks: DailyPicks;
  /** Remembers what Today shows today. */
  recordPicks(picks: DailyPicks): void;
}

const PlannerApiContext = createContext<{ api: PlannerRepo; store: KeyValueStore } | null>(null);
const PlannerContext = createContext<PlannerContextValue | null>(null);

export function PlannerApiProvider({
  api,
  store,
  children,
}: {
  api: PlannerRepo;
  store: KeyValueStore;
  children: ReactNode;
}) {
  const value = useMemo(() => ({ api, store }), [api, store]);
  return <PlannerApiContext.Provider value={value}>{children}</PlannerApiContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePlanner(): PlannerContextValue {
  const value = useContext(PlannerContext);
  if (!value) throw new Error('usePlanner must be used within a PlannerProvider');
  return value;
}

const FLUSH_EVERY_MS = 30_000;
const online = () => typeof navigator === 'undefined' || navigator.onLine !== false;

function runOp(api: PlannerRepo, op: PlannerOp): Promise<void> {
  switch (op.kind) {
    case 'upsertRoutine':
      return api.upsertRoutine(op.routine);
    case 'upsertStep':
      return api.upsertStep(op.step);
    case 'deleteStep':
      return api.deleteStep(op.id);
    case 'tick':
      return api.tick(op.completion);
    case 'untick':
      return api.untick(op.completion);
    case 'upsertVisit':
      return api.upsertVisit(op.visit);
    case 'deleteVisit':
      return api.deleteVisit(op.id);
    case 'saveProduct':
      return api.saveProduct(op.product);
    case 'dismiss':
      return api.dismiss(op.item);
  }
}

export function PlannerProvider({
  memberId,
  now,
  children,
}: {
  memberId: string;
  now: Date;
  children: ReactNode;
}) {
  const services = useContext(PlannerApiContext);
  if (!services) throw new Error('PlannerProvider needs a PlannerApiProvider');
  const { api, store } = services;
  const cacheKey = `pnd.planner.${memberId}`;
  const [status, setStatus] = useState<PlannerStatus>('loading');
  const [snapshot, setSnapshotState] = useState<PlannerSnapshot>(EMPTY_SNAPSHOT);
  const [pending, setPending] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const picksKey = `pnd.daily.${memberId}`;
  const [picksLog, setPicksLog] = useState<Record<string, DailyPicks>>({});
  const snapRef = useRef<PlannerSnapshot>(EMPTY_SNAPSHOT);
  const hasData = useRef(false);
  const nowRef = useRef(now);
  useEffect(() => {
    nowRef.current = now;
  }, [now]);

  const queue = useMemo<WriteQueue>(
    () =>
      createWriteQueue({
        store,
        key: `pnd.planner.queue.${memberId}`,
        run: (op) => runOp(api, op),
      }),
    [api, store, memberId],
  );

  const setSnapshot = useCallback(
    (next: PlannerSnapshot) => {
      snapRef.current = next;
      hasData.current = true;
      setSnapshotState(next);
      void store.setItem(cacheKey, JSON.stringify(next)).catch(() => undefined);
    },
    [store, cacheKey],
  );

  const refresh = useCallback(async () => {
    const at = nowRef.current;
    const today = dayKey(at, snapRef.current.timezone);
    try {
      const fresh = await api.loadAll({
        memberId,
        completionsSince: addDays(today, -60),
        visitsSince: new Date(at.getTime() - 90 * 86_400_000).toISOString(),
        now: at.toISOString(),
      });
      setSnapshot(
        applyOps(
          fresh,
          queue.pending().map((q) => q.op),
        ),
      );
      setStatus('ready');
    } catch {
      // With a cached copy she keeps working offline; without one the lists offer Retry.
      if (!hasData.current) setStatus('error');
    }
  }, [api, memberId, queue, setSnapshot]);

  const flush = useCallback(async () => {
    const result = await queue.flush();
    setPending(queue.pending().length);
    const refused = result.dropped.at(-1);
    if (refused) setNotice(refused.problem.message);
    // Undo refused writes on screen, and pick up what the server added (reminder rows).
    if (refused || result.sent > 0) await refresh();
  }, [queue, refresh]);

  // Cache first, then the server, then anything left in the queue.
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const raw = await store.getItem(cacheKey);
        if (raw && active) {
          setSnapshot(JSON.parse(raw) as PlannerSnapshot);
          setStatus('ready');
        }
      } catch {
        // A broken cache is ignored; the server read follows.
      }
      await queue.load();
      if (!active) return;
      setPending(queue.pending().length);
      await refresh();
      if (active && queue.pending().length > 0) await flush();
    })();
    return () => {
      active = false;
    };
  }, [store, cacheKey, queue, refresh, flush, setSnapshot]);

  useEffect(() => {
    let active = true;
    store
      .getItem(picksKey)
      .then((raw) => {
        if (active && raw) setPicksLog(JSON.parse(raw) as Record<string, DailyPicks>);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [store, picksKey]);

  // Replay when the connection or the app comes back, and every 30 s while writes wait.
  useEffect(() => {
    const onOnline = () => void flush();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void flush();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(() => {
      if (queue.pending().length > 0) void flush();
    }, FLUSH_EVERY_MS);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [flush, queue]);

  /** A tap: on screen now, saved through the queue. */
  const later = useCallback(
    (ops: PlannerOp[]) => {
      setSnapshot(applyOps(snapRef.current, ops));
      void (async () => {
        for (const op of ops) await queue.enqueue(op);
        setPending(queue.pending().length);
        await flush();
      })();
    },
    [queue, flush, setSnapshot],
  );

  /** A write that can meet a plan limit: waits for the server when it can. */
  const now_ = useCallback(
    async (ops: PlannerOp[]): Promise<string | null> => {
      if (queue.pending().length === 0 && online()) {
        try {
          for (const op of ops) {
            await runOp(api, op);
            setSnapshot(applyOp(snapRef.current, op));
          }
          void refresh();
          return null;
        } catch (error) {
          const problem = toPlannerProblem(error);
          if (problem.kind !== 'offline') return problem.message;
          // Offline after all: queue them. Writes are upserts by id, so one that already went
          // through is simply written again.
        }
      }
      later(ops);
      return null;
    },
    [api, queue, later, refresh, setSnapshot],
  );

  const timezone = snapshot.timezone;
  const today = dayKey(now, timezone);

  const routineFor = useCallback((part: Part): PlannerOp[] => {
    if (snapRef.current.routines.some((r) => r.part === part)) return [];
    const name = `${part.charAt(0).toUpperCase()}${part.slice(1)} routine`;
    return [
      {
        kind: 'upsertRoutine',
        routine: {
          id: newId(),
          part,
          name,
          sortOrder: ['morning', 'evening', 'weekly'].indexOf(part),
        },
      },
    ];
  }, []);

  const buildStep = useCallback(
    (input: NewStep, routineId: string): Step => ({
      id: newId(),
      routineId,
      part: input.part,
      name: input.name,
      detail: input.detail ?? null,
      area: input.area ?? 'other',
      reminderTime: input.reminderTime ?? null,
      cadence: input.cadence ?? 'daily',
      weekdays: input.weekdays ?? [],
      startDate: dayKey(nowRef.current, snapRef.current.timezone),
      active: true,
      sortOrder: snapRef.current.steps.length,
      suggestionId: input.suggestionId ?? null,
    }),
    [],
  );

  const stepOps = useCallback(
    (input: NewStep): PlannerOp[] => {
      const routineOps = routineFor(input.part);
      const routineId =
        routineOps[0]?.kind === 'upsertRoutine'
          ? routineOps[0].routine.id
          : snapRef.current.routines.find((r) => r.part === input.part)!.id;
      return [...routineOps, { kind: 'upsertStep', step: buildStep(input, routineId) }];
    },
    [routineFor, buildStep],
  );

  const value = useMemo<PlannerContextValue>(
    () => ({
      status,
      snapshot,
      today,
      timezone,
      pending,
      notice,
      clearNotice: () => setNotice(null),
      retry: () => {
        setStatus('loading');
        void refresh();
      },
      toggle: (stepId, next) =>
        later([{ kind: next ? 'tick' : 'untick', completion: { stepId, date: today } }]),
      addStep: (input) => now_(stepOps(input)),
      updateStep: (step) => later([{ kind: 'upsertStep', step }]),
      deleteStep: (id) => later([{ kind: 'deleteStep', id }]),
      saveVisit: (visit) => now_([{ kind: 'upsertVisit', visit }]),
      deleteVisit: (id) => later([{ kind: 'deleteVisit', id }]),
      saveProduct: async (p) => {
        const message = await now_(stepOps(p.step));
        if (message) return message;
        later([
          {
            kind: 'saveProduct',
            product: {
              id: newId(),
              catalogueProductId: p.catalogueProductId,
              name: p.name,
              category: p.category,
              addedAt: nowRef.current.toISOString(),
            },
          },
        ]);
        return null;
      },
      dismiss: (itemType, itemId) => later([{ kind: 'dismiss', item: { itemType, itemId } }]),
      memberId,
      yesterdayPicks: picksLog[addDays(today, -1)] ?? NO_PICKS,
      recordPicks: (picks) => {
        const current = picksLog[today];
        if (current && JSON.stringify(current) === JSON.stringify(picks)) return;
        const yesterday = addDays(today, -1);
        const next: Record<string, DailyPicks> = { [today]: picks };
        if (picksLog[yesterday]) next[yesterday] = picksLog[yesterday];
        setPicksLog(next);
        void store.setItem(picksKey, JSON.stringify(next)).catch(() => undefined);
      },
    }),
    [
      status,
      snapshot,
      today,
      timezone,
      pending,
      notice,
      refresh,
      later,
      now_,
      stepOps,
      memberId,
      picksLog,
      picksKey,
      store,
    ],
  );

  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}
