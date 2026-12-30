import {
  dayProgress,
  glowScore,
  greetingParts,
  recommendedProducts,
  timeUntil,
  toDateKeyInZone,
  todaysInsights,
  type ForYouCard,
} from '@poise/shared';
import {
  Card,
  DewdropProgress,
  Segmented,
  Stagger,
  StaggerItem,
  TickCircle,
  TickDot,
  cn,
  useReducedMotionSafe,
} from '@poise/ui';
import { Bell, Clock } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useMemo, useState } from 'react';
import { initialTodayTab, type TodayTab } from '../app/devParams';
import sampleAvatar from '../assets/photos/avatar.webp';
import {
  SAMPLE_MEMBER,
  SAMPLE_NEXT_VISIT,
  SAMPLE_REMINDERS,
  SAMPLE_STEPS,
  SAMPLE_SURVEY_ANSWERS,
  hasReminderDueToday,
  type SampleStep,
} from '../sample/data';
import {
  sampleGlowInput,
  sampleHistory,
  sampleInsightInput,
  sampleVisits,
} from '../sample/planner';
import { Chevron, Eyebrow } from './parts';
import { GlowCard } from './today/GlowCard';
import { Insights } from './today/Insights';
import { ProgressChart } from './today/ProgressChart';
import { Recommended } from './today/Recommended';
import { VisitsList } from './today/VisitsList';

export interface TodayProps {
  now: Date;
  done: Record<string, boolean>;
  onToggle: (id: string, next: boolean) => void;
  onOpenCalendar: () => void;
  onOpenEvening: () => void;
  onOpenReminders: () => void;
  /** Whether a reminder falls due today (dot on the bell). */
  reminderDue?: boolean;
  /** Her steps (sample steps plus any added from Recommended, until Phase 3). */
  steps?: SampleStep[];
  /** Adds the step behind a Recommended card to her routine. */
  onAddSuggestion?: (card: ForYouCard) => void;
  /** Her first name. */
  name?: string | null;
  /** Her own photo, if she added one; otherwise her initial shows. */
  photo?: string | null;
  initialTab?: TodayTab;
}

const TABS: { value: TodayTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'routine', label: 'Routine' },
  { value: 'progress', label: 'Progress' },
  { value: 'visits', label: 'Visits' },
];

export function Today({
  now,
  done,
  onToggle,
  onOpenCalendar,
  onOpenEvening,
  onOpenReminders,
  reminderDue = hasReminderDueToday(SAMPLE_REMINDERS),
  steps = SAMPLE_STEPS,
  onAddSuggestion = () => undefined,
  name = SAMPLE_MEMBER.name,
  photo = sampleAvatar,
  initialTab = initialTodayTab(),
}: TodayProps) {
  const reduced = useReducedMotionSafe();
  const [tab, setTab] = useState<TodayTab>(initialTab);
  const today = toDateKeyInZone(now);

  const glow = useMemo(
    () => glowScore(sampleGlowInput(now, steps, done), today),
    [now, steps, done, today],
  );
  const history = useMemo(() => sampleHistory(now, steps, done), [now, steps, done]);
  const insights = useMemo(
    () => todaysInsights(sampleInsightInput(now, steps, done)),
    [now, steps, done],
  );
  // Chosen when Today opens: a product she adds stays, marked Added, and is gone next time.
  const [products] = useState(() => recommendedProducts(SAMPLE_SURVEY_ANSWERS, steps));
  const addedIds = steps.flatMap((s) => (s.suggestionId ? [s.suggestionId] : []));

  return (
    <div
      className="mx-auto w-full max-w-md px-6"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 3.25rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 7.5rem)',
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <Greeting now={now} name={name} photo={photo} />
        <ReminderBell due={reminderDue} onPress={onOpenReminders} />
      </div>

      <Stagger className="mt-4 space-y-3">
        <StaggerItem>
          <GlowCard glow={glow} />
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
              {tab === 'overview' && (
                <>
                  <NextVisitStrip now={now} onPress={onOpenCalendar} />
                  <Insights insights={insights} />
                  <Recommended products={products} addedIds={addedIds} onAdd={onAddSuggestion} />
                </>
              )}
              {tab === 'routine' && (
                <RoutineChecklist
                  steps={steps}
                  done={done}
                  onToggle={onToggle}
                  onOpenEvening={onOpenEvening}
                />
              )}
              {tab === 'progress' && <ProgressChart days={history} streakDays={glow.streakDays} />}
              {tab === 'visits' && <VisitsList visits={sampleVisits(now)} today={today} />}
            </m.div>
          </AnimatePresence>
        </StaggerItem>
      </Stagger>
    </div>
  );
}

/** Compact burgundy strip: the next visit, where and when. */
function NextVisitStrip({ now, onPress }: { now: Date; onPress: () => void }) {
  const visitAt = new Date(`${toDateKeyInZone(now)}T${SAMPLE_NEXT_VISIT.time}:00+03:00`);
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={`Next visit: ${SAMPLE_NEXT_VISIT.service}, ${SAMPLE_NEXT_VISIT.place}, today at ${SAMPLE_NEXT_VISIT.timeLabel}`}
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
        <span className="type-headline block text-[22px] leading-[1.05]">
          {SAMPLE_NEXT_VISIT.service}
        </span>
        <span className="block truncate text-[12px] text-surface/90">
          {SAMPLE_NEXT_VISIT.place}, {SAMPLE_NEXT_VISIT.timeLabel}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-surface px-3 py-1.5 text-[12px] font-bold text-burgundy">
        {timeUntil(visitAt, now)}
      </span>
    </button>
  );
}

/** Routine tab: the dewdrop fills as she ticks this morning's steps; the evening is one tap away. */
function RoutineChecklist({
  steps,
  done,
  onToggle,
  onOpenEvening,
}: {
  steps: SampleStep[];
  done: Record<string, boolean>;
  onToggle: (id: string, next: boolean) => void;
  onOpenEvening: () => void;
}) {
  const morning = steps.filter((s) => s.part === 'morning');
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
                <span className="pe-3 text-[14px] text-muted">{step.time}</span>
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
              <span className="text-[14px] text-muted">9:00 PM</span>
              <Chevron className="me-1 text-muted/70" />
            </button>
          </li>
        </ul>
      </Card>
    </>
  );
}

/** Reminders live behind this bell; a small dot shows when something is due today. */
function ReminderBell({ due, onPress }: { due: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={due ? 'Reminders, something is due today' : 'Reminders'}
      className="relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface text-plum focus:outline-none focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_18%,transparent)]"
    >
      <Bell className="h-[20px] w-[20px]" strokeWidth={2} aria-hidden="true" />
      {due && (
        <span
          data-testid="reminder-dot"
          aria-hidden="true"
          className="absolute end-[11px] top-[10px] h-[9px] w-[9px] rounded-full border-2 border-surface bg-gold"
        />
      )}
    </button>
  );
}

/** Round avatar (her photo, else her initial on soft rose), "Good morning," and her name. */
function Greeting({ now, name, photo }: { now: Date; name: string | null; photo: string | null }) {
  const parts = greetingParts(now, name);
  const initial = parts.name?.charAt(0).toUpperCase();
  return (
    <header className="flex min-w-0 items-center gap-3">
      <span
        data-testid="today-avatar"
        className="flex h-[46px] w-[46px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-pale-rose shadow-[0_0_0_2px_#fff,0_0_0_3px_var(--color-line)]"
      >
        {photo ? (
          <img src={photo} alt="" className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden="true" className="type-headline text-[22px] text-burgundy">
            {initial ?? ''}
          </span>
        )}
      </span>
      <h1 className="min-w-0">
        <span className="block font-sans text-[12.5px] text-muted">
          {parts.salutation}
          {parts.name ? ',' : ''}
        </span>
        {parts.name && (
          <span className="type-headline block truncate text-[26px] leading-[1.05] text-plum">
            {parts.name}
          </span>
        )}
      </h1>
    </header>
  );
}
