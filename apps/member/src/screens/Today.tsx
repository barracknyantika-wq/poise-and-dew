import {
  dailyInsights,
  dailyProducts,
  dayKey,
  dayProgress,
  dueVisits,
  glowScore,
  isDueOn,
  plannerFacts,
  surveyCoverage,
  timeUntil,
  toTimeInZone,
  type DailyProduct,
  type PlannerSnapshot,
  type Step,
  type SurveyAnswers,
  type Visit,
} from '@poise/shared';
import {
  NAV_CLEARANCE,
  Card,
  DewdropProgress,
  Segmented,
  Skeleton,
  Stagger,
  StaggerItem,
  TickCircle,
  TickDot,
  cn,
  useReducedMotionSafe,
} from '@poise/ui';
import { Clock } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { initialTodayTab, type TodayTab } from '../app/devParams';
import { glowInputFrom, historyFrom, nextVisit, visitRows } from '../planner/derive';
import type { DailyPicks, PlannerStatus } from '../planner/PlannerProvider';
import { doneOn, formatTime, timeLabel } from '../planner/view';
import {
  SAMPLE_MEMBER,
  SAMPLE_REMINDERS,
  SAMPLE_SURVEY_ANSWERS,
  hasReminderDueToday,
} from '../sample/data';
import { Chevron, Eyebrow } from './parts';
import { EmptyLine, ListSkeleton, RetryError } from './states';
import { GlowCard } from './today/GlowCard';
import { Insights } from './today/Insights';
import { ProgressChart } from './today/ProgressChart';
import { Recommended } from './today/Recommended';
import { TodayHeader } from './today/TodayHeader';
import { VisitsList } from './today/VisitsList';

export interface TodayProps {
  now: Date;
  /** Her planner as the provider holds it. */
  snapshot: PlannerSnapshot;
  /** Whose planner it is (seeds the daily product order). */
  memberId: string;
  status?: PlannerStatus;
  onRetry?: () => void;
  onToggle: (id: string, next: boolean) => void;
  onOpenCalendar: () => void;
  onOpenEvening: () => void;
  onOpenReminders: () => void;
  /** The avatar in the header opens Me. */
  onOpenMe?: () => void;
  /** Whether a reminder falls due today (dot on the bell). */
  reminderDue?: boolean;
  /** The plus on a Recommended card: save the product and add its step. */
  onAddProduct?: (product: DailyProduct) => void;
  /** "Not for me" on a Recommended card. */
  onDismissProduct?: (product: DailyProduct) => void;
  /** What Today showed yesterday, so today's tip and products differ. */
  yesterdayPicks?: DailyPicks;
  onPicks?: (picks: DailyPicks) => void;
  /** Her first name. */
  name?: string | null;
  /** Her own photo, if she added one; otherwise her initial shows. */
  photo?: string | null;
  initialTab?: TodayTab;
  /** Her survey answers (drive the insights, product picks and the glow score's survey part). */
  survey?: SurveyAnswers | null;
}

const TABS: { value: TodayTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'routine', label: 'Routine' },
  { value: 'progress', label: 'Progress' },
  { value: 'visits', label: 'Visits' },
];

const NO_PICKS: DailyPicks = { tipId: null, productIds: [] };

export function Today({
  now,
  snapshot,
  memberId,
  status = 'ready',
  onRetry = () => undefined,
  onToggle,
  onOpenCalendar,
  onOpenEvening,
  onOpenReminders,
  onOpenMe = () => undefined,
  reminderDue = hasReminderDueToday(SAMPLE_REMINDERS),
  onAddProduct = () => undefined,
  onDismissProduct = () => undefined,
  yesterdayPicks = NO_PICKS,
  onPicks = () => undefined,
  name = SAMPLE_MEMBER.name,
  photo = null,
  initialTab = initialTodayTab(),
  survey = SAMPLE_SURVEY_ANSWERS,
}: TodayProps) {
  const reduced = useReducedMotionSafe();
  const [tab, setTab] = useState<TodayTab>(initialTab);
  const { steps, completions, visits, timezone } = snapshot;
  const today = dayKey(now, timezone);
  const ready = status === 'ready';

  const done = useMemo(() => doneOn(completions, today), [completions, today]);
  const glow = useMemo(
    () =>
      glowScore(
        glowInputFrom(steps, completions, visits, timezone, now, surveyCoverage(survey)),
        today,
      ),
    [steps, completions, visits, timezone, now, survey, today],
  );
  const history = useMemo(
    () => historyFrom(steps, completions, today),
    [steps, completions, today],
  );

  const insightDismissed = useMemo(
    () => new Set(snapshot.dismissals.filter((d) => d.itemType === 'insight').map((d) => d.itemId)),
    [snapshot.dismissals],
  );
  const insights = useMemo(
    () =>
      dailyInsights({
        today,
        facts: plannerFacts(steps, completions, today),
        due: dueVisits(visits, snapshot.intervals, today, (iso) => dayKey(new Date(iso), timezone)),
        survey,
        tips: snapshot.tips,
        dismissed: insightDismissed,
        yesterdayTipId: yesterdayPicks.tipId,
      }),
    [
      today,
      steps,
      completions,
      visits,
      snapshot.intervals,
      snapshot.tips,
      timezone,
      survey,
      insightDismissed,
      yesterdayPicks.tipId,
    ],
  );

  // Chosen when Today opens, her answers change or she turns one down: a product she adds stays,
  // marked Added, and is gone next time.
  const productDismissed = snapshot.dismissals
    .filter((d) => d.itemType === 'product')
    .map((d) => d.itemId);
  const saved = snapshot.products.flatMap((p) =>
    p.catalogueProductId ? [p.catalogueProductId] : [],
  );
  const pickKey = JSON.stringify([
    survey ?? null,
    today,
    productDismissed,
    snapshot.catalogue.length,
  ]);
  const pickProducts = () =>
    dailyProducts({
      memberId,
      today,
      survey,
      catalogue: snapshot.catalogue,
      dismissed: new Set(productDismissed),
      saved: new Set(saved),
      yesterdayIds: yesterdayPicks.productIds,
    });
  const [picked, setPicked] = useState(() => ({ key: pickKey, products: pickProducts() }));
  if (picked.key !== pickKey) setPicked({ key: pickKey, products: pickProducts() });
  const products = picked.products;
  const addedIds = saved;

  const tipId = insights.find((i) => i.kind === 'tip')?.tipId ?? null;
  const productIds = products.map((p) => p.id).join(',');
  useEffect(() => {
    if (ready) onPicks({ tipId, productIds: productIds ? productIds.split(',') : [] });
  }, [ready, tipId, productIds, onPicks]);

  const upcoming = nextVisit(visits, now);

  return (
    <div
      className="mx-auto w-full max-w-md px-6"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)',
        paddingBottom: NAV_CLEARANCE,
      }}
    >
      <TodayHeader
        now={now}
        name={name}
        photo={photo}
        reminderDue={reminderDue}
        onOpenReminders={onOpenReminders}
        onOpenMe={onOpenMe}
      />

      <Stagger className="mt-4 space-y-3">
        <StaggerItem>
          {status === 'loading' ? (
            <Skeleton label="Loading your day" className="h-[188px] w-full rounded-[28px]" />
          ) : (
            ready && <GlowCard glow={glow} />
          )}
        </StaggerItem>

        <StaggerItem>
          <Segmented variant="soft" label="Today" options={TABS} value={tab} onChange={setTab} />
        </StaggerItem>

        <StaggerItem>
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={tab}
              role="tabpanel"
              aria-label={TABS.find((t) => t.value === tab)?.label}
              initial={{ opacity: 0, y: reduced ? 0 : 6 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.2 } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              className="space-y-4"
            >
              {status === 'loading' && <ListSkeleton label="Loading" />}
              {status === 'error' && <RetryError onRetry={onRetry} />}
              {ready && tab === 'overview' && (
                <>
                  {upcoming && (
                    <NextVisitStrip
                      visit={upcoming}
                      now={now}
                      timeZone={timezone}
                      onPress={onOpenCalendar}
                    />
                  )}
                  <Insights insights={insights} />
                  <Recommended
                    products={products}
                    addedIds={addedIds}
                    onAdd={onAddProduct}
                    onDismiss={onDismissProduct}
                  />
                  {!upcoming && insights.length === 0 && products.length === 0 && <EmptyLine />}
                </>
              )}
              {ready && tab === 'routine' && (
                <RoutineChecklist
                  steps={steps.filter((s) => s.part === 'morning' && isDueOn(s, today))}
                  evening={steps.filter((s) => s.part === 'evening' && isDueOn(s, today))}
                  done={done}
                  onToggle={onToggle}
                  onOpenEvening={onOpenEvening}
                />
              )}
              {ready && tab === 'progress' && (
                <ProgressChart days={history} streakDays={glow.streakDays} />
              )}
              {ready && tab === 'visits' && (
                <VisitsList visits={visitRows(visits, timezone, now)} today={today} />
              )}
            </m.div>
          </AnimatePresence>
        </StaggerItem>
      </Stagger>
    </div>
  );
}

/** "today", "tomorrow" or "on Mon 28 Dec" for the visit strip. */
function dayWords(key: string, today: string, tomorrow: string): string {
  if (key === today) return 'today';
  if (key === tomorrow) return 'tomorrow';
  const label = new Date(`${key}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return `on ${label}`;
}

/** Compact burgundy strip: the next visit, where and when. */
function NextVisitStrip({
  visit,
  now,
  timeZone,
  onPress,
}: {
  visit: Visit;
  now: Date;
  timeZone: string;
  onPress: () => void;
}) {
  const at = new Date(visit.startsAt);
  const today = dayKey(now, timeZone);
  const tomorrow = dayKey(new Date(now.getTime() + 86_400_000), timeZone);
  const time = formatTime(toTimeInZone(at, timeZone));
  const when = `${dayWords(dayKey(at, timeZone), today, tomorrow)} at ${time}`;
  const place = visit.venueName ? `${visit.venueName}, ` : '';
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={`Next visit: ${visit.service}, ${place}${when}`}
      className="flex w-full cursor-pointer items-center gap-3 rounded-[22px] bg-[linear-gradient(120deg,#7C3A4E,#5E2B41)] px-3.5 py-3 text-start text-surface shadow-card active:scale-[0.99]"
    >
      <span
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] bg-white/15"
      >
        <Clock className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10.5px] font-bold tracking-[0.14em] text-surface/85 uppercase">
          Next visit
        </span>
        <span className="type-headline block text-[22px] leading-[1.05]">{visit.service}</span>
        <span className="block truncate text-[12px] text-surface/90">
          {place}
          {dayKey(at, timeZone) === today ? time : when.replace(/^on /, '')}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-surface px-3 py-1.5 text-[12px] font-bold text-burgundy">
        {timeUntil(at, now)}
      </span>
    </button>
  );
}

/** Routine tab: the dewdrop fills as she ticks this morning's steps; the evening is one tap away. */
function RoutineChecklist({
  steps: morning,
  evening,
  done,
  onToggle,
  onOpenEvening,
}: {
  /** This morning's steps due today. */
  steps: Step[];
  evening: Step[];
  done: Record<string, boolean>;
  onToggle: (id: string, next: boolean) => void;
  onOpenEvening: () => void;
}) {
  if (morning.length === 0 && evening.length === 0) {
    return <EmptyLine body="Add your first step in Routines." />;
  }
  const eveningTimes = evening.flatMap((s) => (s.reminderTime ? [s.reminderTime] : [])).sort();
  const progress = dayProgress(morning.filter((s) => done[s.id]).length, morning.length);
  return (
    <>
      <Card data-capture="glow-card" className="flex items-center gap-4 px-5 py-4">
        <DewdropProgress
          fill={progress.fraction}
          size={72}
          label={`${progress.done} of ${progress.total} steps done`}
          className="mx-2"
        />
        <div className="min-w-0">
          <Eyebrow>This morning</Eyebrow>
          <p
            className="type-numeral mt-0.5 text-[calc(2.375rem*var(--heading-scale))] text-burgundy"
            aria-hidden="true"
          >
            {progress.done} of {progress.total}
          </p>
          <p className="mt-1.5 text-[13.5px] leading-snug text-muted" aria-live="polite">
            steps done. {progress.message}
          </p>
        </div>
      </Card>
      <Card className="px-3 py-1">
        <ul className="divide-y divide-line">
          {morning.map((step) => {
            const isDone = Boolean(done[step.id]);
            return (
              <li key={step.id} className="flex items-center gap-1 py-1">
                <TickCircle
                  checked={isDone}
                  onChange={(next) => onToggle(step.id, next)}
                  label={step.name}
                />
                <m.span
                  className={cn(
                    'flex-1 text-[15.5px]',
                    isDone && 'line-through decoration-muted/40',
                  )}
                  animate={{ opacity: isDone ? 0.5 : 1 }}
                  transition={{ duration: 0.3 }}
                >
                  {step.name}
                </m.span>
                <span className="pe-3 text-[14px] text-muted">{timeLabel(step)}</span>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={onOpenEvening}
              className="flex min-h-14 w-full cursor-pointer items-center gap-1 text-start"
            >
              <span
                aria-hidden="true"
                className="inline-flex h-11 w-11 items-center justify-center"
              >
                <TickDot checked={false} />
              </span>
              <span className="flex-1 text-[15.5px]">Evening routine</span>
              <span className="text-[14px] text-muted">
                {eveningTimes[0] ? formatTime(eveningTimes[0]) : 'Any time'}
              </span>
              <Chevron className="me-1 text-muted/70" />
            </button>
          </li>
        </ul>
      </Card>
    </>
  );
}
