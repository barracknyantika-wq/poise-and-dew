import {
  dayProgress,
  forYouCards,
  greetingParts,
  longDate,
  timeUntil,
  toDateKeyInZone,
  type ForYouCard,
} from '@poise/shared';
import {
  Card,
  DewdropProgress,
  PressableCard,
  Stagger,
  StaggerItem,
  TickCircle,
  cn,
} from '@poise/ui';
import { Bell } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useState } from 'react';
import nailStudio from '../assets/photos/nail-studio.webp';
import {
  SAMPLE_MEMBER,
  SAMPLE_NEXT_VISIT,
  SAMPLE_REMINDERS,
  SAMPLE_STEPS,
  SAMPLE_SURVEY_ANSWERS,
  hasReminderDueToday,
  type SampleStep,
} from '../sample/data';
import { ForYouCards } from './ForYouCards';
import { Chevron, Eyebrow } from './parts';

export interface TodayProps {
  now: Date;
  done: Record<string, boolean>;
  onToggle: (id: string, next: boolean) => void;
  onOpenCalendar: () => void;
  onOpenEvening: () => void;
  onOpenReminders: () => void;
  /** Whether a reminder falls due today (gold dot on the bell). */
  reminderDue?: boolean;
  /** Her steps (sample steps plus any added from For you, until Phase 3). */
  steps?: SampleStep[];
  /** Adds the step from a For you card to her routine. */
  onAddSuggestion?: (card: ForYouCard) => void;
}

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
}: TodayProps) {
  const MORNING = steps.filter((s) => s.part === 'morning');
  // Chosen when Today opens: a card she adds now stays, marked Added, and is gone next time.
  const [cards] = useState(() => forYouCards(SAMPLE_SURVEY_ANSWERS, steps));
  const addedIds = steps.flatMap((s) => (s.suggestionId ? [s.suggestionId] : []));
  const doneCount = MORNING.filter((s) => done[s.id]).length;
  const progress = dayProgress(doneCount, MORNING.length);
  // "What is left": the steps still open when the screen opened. Ticked ones stay, softly dimmed.
  const [leftIds] = useState(() => MORNING.filter((s) => !done[s.id]).map((s) => s.id));
  const left = MORNING.filter((s) => leftIds.includes(s.id));

  const visitAt = new Date(`${toDateKeyInZone(now)}T${SAMPLE_NEXT_VISIT.time}:00+03:00`);

  return (
    <div className="relative">
      {/* Photo header: warmth behind the greeting, fading into the page under a rose veil */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[260px] overflow-hidden">
        <img
          src={nailStudio}
          alt=""
          className="h-full w-full object-cover object-[50%_30%]"
          style={{
            maskImage: 'linear-gradient(180deg, black 0%, black 35%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(180deg, black 0%, black 35%, transparent 100%)',
          }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--color-blush)_82%,transparent)_0%,color-mix(in_srgb,var(--color-rose)_88%,transparent)_45%,var(--color-blush)_100%)]" />
      </div>

      <div
        className="relative mx-auto w-full max-w-md px-6"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top) + 3.25rem)',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 7.5rem)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <Greeting now={now} name={SAMPLE_MEMBER.name} />
          <ReminderBell due={reminderDue} onPress={onOpenReminders} />
        </div>

        <Stagger className="mt-6 space-y-4">
          <StaggerItem>
            <PressableCard
              tone="burgundy"
              onPress={onOpenCalendar}
              className="px-[18px] pt-5 pb-4"
              aria-label={`Next visit: ${SAMPLE_NEXT_VISIT.service}, ${SAMPLE_NEXT_VISIT.place}, today at ${SAMPLE_NEXT_VISIT.timeLabel}`}
            >
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-surface/85">
                Next visit
              </p>
              <p className="type-headline mt-0.5 text-[calc(1.875rem*var(--heading-scale))]">
                {SAMPLE_NEXT_VISIT.service}
              </p>
              <p className="mt-1 text-[14px] text-surface/90">
                {SAMPLE_NEXT_VISIT.place}, today at {SAMPLE_NEXT_VISIT.timeLabel}
              </p>
              <span className="mt-3 inline-flex min-h-8 items-center rounded-full bg-surface px-3.5 text-[13px] font-semibold text-burgundy">
                {timeUntil(visitAt, now)}
              </span>
            </PressableCard>
          </StaggerItem>

          <StaggerItem>
            <Card data-capture="glow-card" className="flex items-center gap-4 px-5 py-4">
              <DewdropProgress
                fill={progress.fraction}
                size={72}
                label={`${progress.done} of ${progress.total} steps done`}
                className="mx-2"
              />
              <div className="min-w-0">
                <Eyebrow>Your glow today</Eyebrow>
                <p
                  className="type-numeral mt-0.5 text-[calc(2.375rem*var(--heading-scale))] text-burgundy"
                  aria-hidden="true"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <m.span
                      key={progress.done}
                      className="inline-block"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0, transition: { duration: 0.2 } }}
                      exit={{ opacity: 0, y: -8, transition: { duration: 0.1 } }}
                    >
                      {progress.done}
                    </m.span>
                  </AnimatePresence>{' '}
                  of {progress.total}
                </p>
                <p className="mt-1.5 text-[13.5px] leading-snug text-muted" aria-live="polite">
                  steps done. {progress.message}
                </p>
              </div>
            </Card>
          </StaggerItem>

          <StaggerItem>
            <Card className="px-3 py-1">
              <ul className="divide-y divide-line">
                {left.map((step) => {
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
                      <span className="pe-3 text-[14px] text-muted">Morning</span>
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
                      <span className="block h-7 w-7 rounded-full border-[1.5px] border-muted/50" />
                    </span>
                    <span className="flex-1 text-[15.5px]">Evening routine</span>
                    <span className="text-[14px] text-muted">9:00 PM</span>
                    <Chevron className="me-1 text-muted/70" />
                  </button>
                </li>
              </ul>
            </Card>
          </StaggerItem>

          {cards.length > 0 && (
            <StaggerItem>
              <Eyebrow>For you</Eyebrow>
              <ForYouCards
                className="mt-2.5"
                cards={cards}
                addedIds={addedIds}
                onAdd={onAddSuggestion}
              />
            </StaggerItem>
          )}
        </Stagger>
      </div>
    </div>
  );
}

/** Reminders live behind this bell; a small gold dot shows when something is due today. */
function ReminderBell({ due, onPress }: { due: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={due ? 'Reminders, something is due today' : 'Reminders'}
      className="relative -me-1 -mt-1 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/85 text-burgundy shadow-card focus:outline-none focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_18%,transparent)]"
    >
      <Bell className="h-[21px] w-[21px]" strokeWidth={2} aria-hidden="true" />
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

/** Date eyebrow, then the salutation with the first name set apart in italic burgundy. */
function Greeting({ now, name }: { now: Date; name: string | null }) {
  const parts = greetingParts(now, name);
  return (
    <header>
      <p className="type-eyebrow flex items-center gap-2 text-plum/75">
        <span aria-hidden="true" className="h-px w-6 bg-gold/70" />
        {longDate(now)}
      </p>
      <h1 className="type-display mt-2 text-plum">
        {parts.salutation}
        {parts.name && (
          <>
            ,<span className="type-accent block text-burgundy">{parts.name}</span>
          </>
        )}
      </h1>
    </header>
  );
}
