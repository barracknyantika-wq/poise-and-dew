// The offline write queue (task 1.13). Writes are kept on the phone in order and replayed
// oldest first when the connection returns. An offline error stops the replay (try again
// later); a plan limit or other refusal drops that write and reports it, so the app can undo
// it on screen and show the server's words, then the replay carries on.
import { toPlannerProblem, type PlannerProblem } from './errors';
import type { Completion, Dismissal, MemberProduct, Routine, Step, Visit } from './types';

export type PlannerOp =
  | { kind: 'upsertRoutine'; routine: Routine }
  | { kind: 'upsertStep'; step: Step }
  | { kind: 'deleteStep'; id: string }
  | { kind: 'tick'; completion: Completion }
  | { kind: 'untick'; completion: Completion }
  | { kind: 'upsertVisit'; visit: Visit }
  | { kind: 'deleteVisit'; id: string }
  | { kind: 'saveProduct'; product: MemberProduct }
  | { kind: 'dismiss'; item: Pick<Dismissal, 'itemType' | 'itemId'> };

export interface QueuedOp {
  id: string;
  op: PlannerOp;
  queuedAt: string;
}

export interface QueueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface FlushResult {
  sent: number;
  dropped: { op: QueuedOp; problem: PlannerProblem }[];
  /** True when the replay stopped because she is offline. */
  offline: boolean;
}

export interface WriteQueue {
  /** Reads what a previous session left behind. */
  load(): Promise<QueuedOp[]>;
  pending(): QueuedOp[];
  enqueue(op: PlannerOp): Promise<QueuedOp>;
  flush(): Promise<FlushResult>;
}

let counter = 0;
const nextId = () => `${Date.now().toString(36)}-${(counter++).toString(36)}`;

export function createWriteQueue({
  store,
  key,
  run,
  now = () => new Date(),
}: {
  store: QueueStore;
  key: string;
  run: (op: PlannerOp) => Promise<void>;
  now?: () => Date;
}): WriteQueue {
  let items: QueuedOp[] = [];
  let loading: Promise<QueuedOp[]> | null = null;
  let flushing: Promise<FlushResult> | null = null;

  const persist = () => store.setItem(key, JSON.stringify(items));

  /** Reads the saved queue once; every caller waits for the same read. */
  function load() {
    loading ??= (async () => {
      try {
        const raw = await store.getItem(key);
        const saved = raw ? (JSON.parse(raw) as QueuedOp[]) : [];
        items = Array.isArray(saved) ? saved : [];
      } catch {
        // A broken cache is dropped rather than blocking her.
      }
      return items;
    })();
    return loading;
  }

  async function doFlush(): Promise<FlushResult> {
    await load();
    const result: FlushResult = { sent: 0, dropped: [], offline: false };
    while (items.length > 0) {
      const head = items[0]!;
      try {
        await run(head.op);
        result.sent++;
      } catch (error) {
        const problem = toPlannerProblem(error);
        if (problem.kind === 'offline') {
          result.offline = true;
          break;
        }
        result.dropped.push({ op: head, problem });
      }
      items = items.slice(1);
      await persist();
    }
    return result;
  }

  return {
    load,
    pending: () => items,
    async enqueue(op) {
      // What a previous session saved goes first.
      await load();
      const queued: QueuedOp = { id: nextId(), op, queuedAt: now().toISOString() };
      items = [...items, queued];
      await persist();
      return queued;
    },
    flush() {
      flushing ??= doFlush().finally(() => {
        flushing = null;
      });
      return flushing;
    },
  };
}
