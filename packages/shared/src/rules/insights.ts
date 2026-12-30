// "Today's insights" on Today (task 1.7): small cards chosen from her own planner data.
// Pure function, no I/O. Only facts the app already holds are used. There is no UV card: the
// app has no weather source, and we never show made-up conditions. If a weather source is added
// later it becomes one more rule here, fed by real data.

export type InsightKind = 'on_track' | 'missed_step' | 'rebook' | 'spf';

export interface Insight {
  id: InsightKind;
  /** Card colour family on Today. */
  tone: 'sage' | 'rose' | 'gold';
  title: string;
  detail: string;
}

export interface InsightStep {
  name: string;
  part: 'morning' | 'evening' | 'weekly';
  done: boolean;
}

export interface RebookingDue {
  service: string;
  /** YYYY-MM-DD of her last visit for this service. */
  lastVisit: string;
  /** How often she usually goes, in days (from rebooking intervals). */
  everyDays: number;
}

export interface InsightInput {
  /** YYYY-MM-DD in her time zone. */
  today: string;
  /** Steps due today (any part), with whether she ticked them. */
  todaySteps: InsightStep[];
  /** Steps that were due yesterday and stayed unticked. */
  missedYesterday: string[];
  /** Names of the steps in her morning routine. */
  morningStepNames: string[];
  rebooking: RebookingDue[];
}

/** A rebooking card shows from this many days before the usual interval ends. */
export const REBOOK_NOTICE_DAYS = 3;

const DAY_MS = 86_400_000;
const keyToUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
const daysBetween = (from: string, to: string) =>
  Math.round((keyToUtc(to) - keyToUtc(from)) / DAY_MS);

const SPF = /\b(spf|sunscreen|sun screen|sunblock)\b/i;

function list(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function shortDate(key: string): string {
  return new Date(keyToUtc(key)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

/** The cards for Today, in order: on track, a missed step, a rebooking, SPF. */
export function todaysInsights(input: InsightInput): Insight[] {
  const out: Insight[] = [];

  const total = input.todaySteps.length;
  const done = input.todaySteps.filter((s) => s.done).length;
  if (total > 0 && done * 2 >= total) {
    out.push({
      id: 'on_track',
      tone: 'sage',
      title: done === total ? 'Every step done today' : 'Your routine is on track',
      detail: `${done} of ${total} steps done today`,
    });
  }

  if (input.missedYesterday.length === 1) {
    out.push({
      id: 'missed_step',
      tone: 'rose',
      title: `${input.missedYesterday[0]} was missed yesterday`,
      detail: 'Pick it up again today',
    });
  } else if (input.missedYesterday.length > 1) {
    out.push({
      id: 'missed_step',
      tone: 'rose',
      title: `${input.missedYesterday.length} steps were missed yesterday`,
      detail: list(input.missedYesterday),
    });
  }

  const due = input.rebooking
    .filter((r) => r.everyDays > 0)
    .map((r) => ({ ...r, left: r.everyDays - daysBetween(r.lastVisit, input.today) }))
    .filter((r) => r.left <= REBOOK_NOTICE_DAYS)
    .sort((a, b) => a.left - b.left)[0];
  if (due) {
    const when =
      due.left > 1
        ? `Due in ${due.left} days`
        : due.left === 1
          ? 'Due tomorrow'
          : due.left === 0
            ? 'Due today'
            : 'Overdue';
    out.push({
      id: 'rebook',
      tone: 'gold',
      title: `Time to rebook ${due.service.toLowerCase()}`,
      detail: `${when}. Last visit ${shortDate(due.lastVisit)}`,
    });
  }

  if (input.morningStepNames.length > 0 && !input.morningStepNames.some((n) => SPF.test(n))) {
    out.push({
      id: 'spf',
      tone: 'gold',
      title: 'Add SPF to your morning',
      detail: 'A last step before you head out',
    });
  }

  return out;
}
