import {
  addDays,
  dayProgress,
  isDueOn,
  partOfDay,
  plannerFacts,
  validateNewStep,
  weekdayOf,
  type Cadence,
  type Completion,
  type Step,
} from '@poise/shared';
import {
  Button,
  Card,
  Chip,
  DewdropWeek,
  HeaderBell,
  InlineAlert,
  PageHeader,
  ProgressRingCard,
  Segmented,
  Sheet,
  TickCircle,
  cn,
} from '@poise/ui';
import { Check } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { NewStep, PlannerStatus } from '../planner/PlannerProvider';
import { doneOn, timeLabel } from '../planner/view';
import { SAMPLE_REMINDERS, hasReminderDueToday, type RoutinePart } from '../sample/data';
import { Eyebrow, Screen, TextField } from './parts';
import { EmptyLine, ListSkeleton, RetryError } from './states';

type View = 'day' | 'week';
const VIEWS: { value: View; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
];
const SCHEDULES: { value: Cadence; label: string }[] = [
  { value: 'daily', label: 'Every day' },
  { value: 'every_other_day', label: 'Every other day' },
  { value: 'weekdays', label: 'Chosen days' },
];

const PART_LINE: Record<RoutinePart, string> = {
  morning: 'Morning routine',
  evening: 'Evening routine',
  weekly: 'Weekly care',
};

/** Category dot: skin sage, hair burgundy, nails gold, body and anything else rose. */
const AREA_DOT: Record<Step['area'], string> = {
  skin: 'bg-sage',
  hair: 'bg-burgundy',
  nails: 'bg-gold',
  other: 'bg-rose',
};

/** Monday first, as the week strip shows it; `dow` is 0 = Sunday like the database. */
const WEEKDAYS = [
  { name: 'Monday', dow: 1 },
  { name: 'Tuesday', dow: 2 },
  { name: 'Wednesday', dow: 3 },
  { name: 'Thursday', dow: 4 },
  { name: 'Friday', dow: 5 },
  { name: 'Saturday', dow: 6 },
  { name: 'Sunday', dow: 0 },
] as const;

const stepsOn = (steps: Step[], date: string) => steps.filter((s) => isDueOn(s, date));

const summary = (done: number, total: number) =>
  total === 0 ? 'No steps today yet' : `${done} of ${total} done today`;

export interface RoutinesProps {
  /** Her active steps. */
  steps: Step[];
  /** Her ticks (the last 60 days). */
  completions: Completion[];
  /** YYYY-MM-DD in her time zone. */
  today: string;
  now?: Date;
  status?: PlannerStatus;
  onRetry?: () => void;
  onToggle: (id: string, next: boolean) => void;
  /** Her plan's step limit (checked here first; the server has the last word). */
  maxSteps?: number | null;
  /** Saves a new step; resolves to an error message, or null once saved. */
  onAddStep?: (step: NewStep) => Promise<string | null>;
  onUpdateStep?: (step: Step) => void;
  onDeleteStep?: (id: string) => void;
  /** Opens Reminders (the bell). */
  onOpenReminders?: () => void;
  /** Shows the bell's dot. */
  reminderDue?: boolean;
  initialView?: View;
}

export function Routines({
  steps: allSteps,
  completions,
  today,
  now = new Date(),
  status = 'ready',
  onRetry = () => {},
  onToggle,
  maxSteps = null,
  onAddStep = async () => null,
  onUpdateStep = () => {},
  onDeleteStep = () => {},
  onOpenReminders = () => {},
  reminderDue = hasReminderDueToday(SAMPLE_REMINDERS),
  initialView = 'day',
}: RoutinesProps) {
  const [view, setView] = useState<View>(initialView);
  const todayIndex = (weekdayOf(today) + 6) % 7;
  const weekStart = addDays(today, -todayIndex);
  const [selectedDay, setSelectedDay] = useState(todayIndex);
  const [quickName, setQuickName] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<{ step: Step | null } | null>(null);

  const done = doneOn(completions, today);
  const todaySteps = stepsOn(allSteps, today);
  const progress = dayProgress(todaySteps.filter((s) => done[s.id]).length, todaySteps.length);
  const partNow: RoutinePart = partOfDay(now) === 'morning' ? 'morning' : 'evening';
  const streak = plannerFacts(allSteps, completions, today).streak;
  const ready = status === 'ready';

  async function quickAdd(e: FormEvent) {
    e.preventDefault();
    const check = validateNewStep(quickName, allSteps.length, maxSteps);
    if (!check.ok) {
      setQuickError(check.message);
      return;
    }
    setBusy(true);
    const message = await onAddStep({ name: check.name, part: partNow });
    setBusy(false);
    if (message) {
      setQuickError(message);
      return;
    }
    setQuickName('');
    setQuickError(null);
  }

  // Past days and today fill with her real ticks; later days stay empty.
  const week = WEEKDAYS.map(({ name }, i) => {
    const date = addDays(weekStart, i);
    const due = stepsOn(allSteps, date);
    const ticked = doneOn(completions, date);
    const share = due.length === 0 ? 0 : due.filter((s) => ticked[s.id]).length / due.length;
    return {
      label: name.charAt(0),
      name,
      fill: i <= todayIndex ? share : 0,
      isToday: i === todayIndex,
    };
  });

  return (
    <Screen withHeader>
      <PageHeader
        title="Routines"
        subtitle={ready ? summary(progress.done, progress.total) : undefined}
        actions={<HeaderBell due={reminderDue} onPress={onOpenReminders} size="lg" />}
      />
      <Segmented
        label="Routine view"
        options={VIEWS}
        value={view}
        onChange={setView}
        size="lg"
        className="mt-2"
      />

      {status === 'loading' && <ListSkeleton label="Loading your routines" rows={4} />}
      {status === 'error' && <RetryError onRetry={onRetry} />}
      {ready &&
        (view === 'day' ? (
          <>
            <ProgressRingCard className="mt-4" done={progress.done} total={progress.total} />
            {allSteps.length === 0 ? (
              <EmptyLine body="Add your first step below." />
            ) : (
              <Checklist
                steps={todaySteps}
                done={done}
                onToggle={onToggle}
                onOpen={(step) => setSheet({ step })}
              />
            )}
            <form onSubmit={(e) => void quickAdd(e)} className="mt-3" noValidate>
              <div className="flex items-center gap-2">
                <input
                  aria-label="Add a step for today"
                  placeholder="Add a step for today"
                  value={quickName}
                  maxLength={80}
                  onChange={(e) => {
                    setQuickName(e.target.value);
                    setQuickError(null);
                  }}
                  className="min-h-12 min-w-0 flex-1 rounded-[var(--radius-field)] border border-line bg-surface px-4 text-[15px] text-plum placeholder:text-muted/70"
                />
                <Button
                  type="submit"
                  disabled={busy || quickName.trim().length === 0}
                  className="min-h-12"
                >
                  Add
                </Button>
              </div>
              {quickError && (
                <InlineAlert tone="error" className="mt-2">
                  {quickError}
                </InlineAlert>
              )}
            </form>
            <Button
              variant="dashed"
              block
              className="mt-3 min-h-14"
              onClick={() => setSheet({ step: null })}
            >
              Add a step with a time
            </Button>
          </>
        ) : (
          <WeekView
            week={week}
            weekStart={weekStart}
            today={todayIndex}
            selected={selectedDay}
            onSelect={setSelectedDay}
            steps={allSteps}
            completions={completions}
            streak={streak}
            onToggle={onToggle}
            onOpen={(step) => setSheet({ step })}
          />
        ))}

      <StepSheet
        key={sheet?.step?.id ?? (sheet ? 'new' : 'closed')}
        open={sheet !== null}
        step={sheet?.step ?? null}
        onClose={() => setSheet(null)}
        validate={(name) => validateNewStep(name, allSteps.length, maxSteps)}
        onDelete={(id) => {
          onDeleteStep(id);
          setSheet(null);
        }}
        onSave={async (values) => {
          const editing = sheet?.step;
          if (editing) {
            onUpdateStep({ ...editing, ...values });
          } else {
            const message = await onAddStep({ ...values, part: partNow });
            if (message) return message;
          }
          setSheet(null);
          return null;
        }}
      />
    </Screen>
  );
}

function Checklist({
  steps,
  done,
  onToggle,
  onOpen,
  readOnlyDone,
}: {
  steps: Step[];
  done: Record<string, boolean>;
  onToggle?: (id: string, next: boolean) => void;
  onOpen?: (step: Step) => void;
  /** Week view, a past day: no ticks, a quiet check on each step she did. */
  readOnlyDone?: boolean;
}) {
  if (steps.length === 0) {
    return (
      <Card className="mt-4 px-5 py-5">
        <p className="text-[15px] text-muted">No steps for this day.</p>
      </Card>
    );
  }
  return (
    <Card className="mt-4 px-2 py-1">
      <ul aria-label="Steps" className="divide-y divide-line" data-testid="checklist">
        {steps.map((step) => {
          const isDone = Boolean(done[step.id]);
          return (
            <li key={step.id} className="flex items-center gap-1" data-testid="checklist-row">
              <button
                type="button"
                disabled={!onOpen}
                onClick={() => onOpen?.(step)}
                aria-label={onOpen ? `Edit ${step.name}` : undefined}
                className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[14px] px-3 text-start disabled:cursor-default"
              >
                <span
                  aria-hidden="true"
                  data-testid="area-dot"
                  data-area={step.area}
                  className={cn('h-2.5 w-2.5 shrink-0 rounded-full', AREA_DOT[step.area])}
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      'block text-[15.5px] font-semibold text-plum',
                      isDone && 'opacity-80',
                    )}
                  >
                    {step.name}
                  </span>
                  <span className="block text-[13px] text-muted">
                    {PART_LINE[step.part]} · {timeLabel(step)}
                  </span>
                </span>
              </button>
              {onToggle ? (
                <TickCircle
                  size="lg"
                  checked={isDone}
                  onChange={(next) => onToggle(step.id, next)}
                  label={step.name}
                />
              ) : (
                readOnlyDone &&
                isDone && (
                  <span className="flex h-12 w-12 items-center justify-center text-sage">
                    <Check aria-label="Done" className="h-5 w-5" strokeWidth={2.4} />
                  </span>
                )
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function WeekView({
  week,
  weekStart,
  today,
  selected,
  onSelect,
  steps,
  completions,
  streak,
  onToggle,
  onOpen,
}: {
  week: { label: string; name: string; fill: number; isToday: boolean }[];
  weekStart: string;
  today: number;
  selected: number;
  onSelect: (day: number) => void;
  steps: Step[];
  completions: Completion[];
  streak: number;
  onToggle: (id: string, next: boolean) => void;
  onOpen: (step: Step) => void;
}) {
  const date = addDays(weekStart, selected);
  const daySteps = stepsOn(steps, date);
  const done = doneOn(completions, date);
  const isToday = selected === today;
  return (
    <>
      {/* Bleeds 16 px past the page padding so seven 48 px days fit on a 360 px phone. */}
      <Card className="-mx-4 mt-4 px-0 pt-4 pb-3">
        <div className="mb-3 flex items-baseline justify-between px-5">
          <Eyebrow>This week</Eyebrow>
          {streak > 0 && (
            <span className="text-[14px] font-semibold text-burgundy">
              {streak === 1 ? '1 day streak' : `${streak} day streak`}
            </span>
          )}
        </div>
        {/* 13 px + half a 22 px drop = the centre of a 48 px day button below. */}
        <DewdropWeek days={week} className="px-[13px]" />
        <div className="mt-2 flex justify-between" role="group" aria-label="Choose a day">
          {week.map((d, i) => (
            <button
              key={d.name}
              type="button"
              aria-pressed={i === selected}
              aria-label={d.isToday ? `${d.name}, today` : d.name}
              onClick={() => onSelect(i)}
              className={cn(
                'flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full text-[13px] font-semibold',
                i === selected ? 'bg-burgundy text-surface' : 'text-muted',
              )}
            >
              {d.name.slice(0, 3)}
            </button>
          ))}
        </div>
      </Card>
      <h2 className="mt-6 mb-1 ps-1 text-[15px] font-semibold text-plum">
        {isToday ? 'Today' : WEEKDAYS[selected]!.name}
      </h2>
      {isToday ? (
        <Checklist steps={daySteps} done={done} onToggle={onToggle} onOpen={onOpen} />
      ) : (
        <Checklist steps={daySteps} done={done} readOnlyDone={selected < today} />
      )}
    </>
  );
}

function StepSheet({
  open,
  step,
  onClose,
  validate,
  onSave,
  onDelete,
}: {
  open: boolean;
  step: Step | null;
  onClose: () => void;
  validate: (name: string) => ReturnType<typeof validateNewStep>;
  onSave: (
    values: Pick<Step, 'name' | 'reminderTime' | 'cadence' | 'weekdays'>,
  ) => Promise<string | null>;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState(step?.name ?? '');
  const [time, setTime] = useState(step?.reminderTime ?? '');
  const [cadence, setCadence] = useState<Cadence>(step?.cadence ?? 'daily');
  const [days, setDays] = useState<number[]>(step?.weekdays ?? []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    // Editing keeps her count the same, so only the name rules apply.
    const check = step ? validateNewStep(name, 0, null) : validate(name);
    if (!check.ok) {
      setError(check.message);
      return;
    }
    if (cadence === 'weekdays' && days.length === 0) {
      setError('Choose at least one day.');
      return;
    }
    setBusy(true);
    const message = await onSave({
      name: check.name,
      reminderTime: time || null,
      cadence,
      weekdays: cadence === 'weekdays' ? [...days].sort() : [],
    });
    setBusy(false);
    if (message) setError(message);
  }

  return (
    <Sheet open={open} onClose={onClose} title={step ? 'Edit step' : 'Add a step'}>
      <div className="space-y-4">
        <TextField
          label="Step"
          placeholder="Vitamin C serum"
          value={name}
          maxLength={80}
          onChange={(next) => {
            setName(next);
            setError(null);
          }}
        />
        <TextField label="Reminder time" type="time" value={time} onChange={setTime} />
        <div>
          <span className="mb-2 block text-[13px] font-semibold text-muted">How often</span>
          <div className="flex flex-wrap gap-2">
            {SCHEDULES.map((s) => (
              <Chip
                key={s.value}
                className="min-h-12"
                selected={cadence === s.value}
                onToggle={() => {
                  setCadence(s.value);
                  setError(null);
                }}
              >
                {s.label}
              </Chip>
            ))}
          </div>
          {cadence === 'weekdays' && (
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Days">
              {WEEKDAYS.map((d) => (
                <Chip
                  key={d.name}
                  className="min-h-12 min-w-12 justify-center"
                  selected={days.includes(d.dow)}
                  onToggle={() => {
                    setDays((current) =>
                      current.includes(d.dow)
                        ? current.filter((x) => x !== d.dow)
                        : [...current, d.dow],
                    );
                    setError(null);
                  }}
                >
                  {d.name.slice(0, 3)}
                </Chip>
              ))}
            </div>
          )}
        </div>
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        <Button block onClick={() => void save()} disabled={busy || name.trim().length === 0}>
          Save step
        </Button>
        {step && (
          <Button variant="ghost" block className="min-h-12" onClick={() => onDelete(step.id)}>
            Delete step
          </Button>
        )}
      </div>
    </Sheet>
  );
}
