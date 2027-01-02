import { dayProgress, partOfDay, toDateKeyInZone, validateNewStep } from '@poise/shared';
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
import {
  SAMPLE_REMINDERS,
  SAMPLE_STEPS,
  hasReminderDueToday,
  type RoutinePart,
  type SampleStep,
} from '../sample/data';
import { Eyebrow, Screen, TextField } from './parts';

type View = 'day' | 'week';
const VIEWS: { value: View; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
];
const SCHEDULES = ['Every day', 'Every other day', 'Chosen days'] as const;

const PART_LINE: Record<RoutinePart, string> = {
  morning: 'Morning routine',
  evening: 'Evening routine',
  weekly: 'Weekly care',
};

/** Category dot: skin sage, hair burgundy, nails gold, body and anything else rose. */
const AREA_DOT: Record<NonNullable<SampleStep['area']>, string> = {
  skin: 'bg-sage',
  hair: 'bg-burgundy',
  nails: 'bg-gold',
  other: 'bg-rose',
};

const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

/** Monday = 0 … Sunday = 6, for the calendar day `now` falls on in Nairobi. */
function weekdayIndex(now: Date): number {
  const [y, m, d] = toDateKeyInZone(now).split('-').map(Number) as [number, number, number];
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** The weekday a weekly step names in its detail ("Saturdays"), or null when it names none. */
function weeklyDay(step: SampleStep): number | null {
  const i = WEEKDAYS.findIndex((day) => step.detail.startsWith(day));
  return i >= 0 ? i : null;
}

/** Her steps for one weekday: every daily step, plus weekly ones on their day (or undated). */
function stepsForDay(steps: SampleStep[], weekday: number): SampleStep[] {
  return steps.filter((s) => {
    if (s.part !== 'weekly') return true;
    const day = weeklyDay(s);
    return day === null || day === weekday;
  });
}

const summary = (done: number, total: number) =>
  total === 0 ? 'No steps today yet' : `${done} of ${total} done today`;

export interface RoutinesProps {
  done: Record<string, boolean>;
  onToggle: (id: string, next: boolean) => void;
  /** Her steps (sample steps plus any she added, until Phase 3). */
  steps?: SampleStep[];
  now?: Date;
  /** Her plan's step limit; null means unlimited. */
  maxSteps?: number | null;
  /** Adds a step she typed (already checked against her plan). */
  onAddStep?: (step: Pick<SampleStep, 'name' | 'time' | 'part'>) => void;
  /** Saves an edited step. */
  onUpdateStep?: (step: SampleStep) => void;
  /** Opens Reminders (the bell). */
  onOpenReminders?: () => void;
  /** Shows the bell's dot. */
  reminderDue?: boolean;
  initialView?: View;
}

export function Routines({
  done,
  onToggle,
  steps: allSteps = SAMPLE_STEPS,
  now = new Date(),
  maxSteps = null,
  onAddStep = () => {},
  onUpdateStep = () => {},
  onOpenReminders = () => {},
  reminderDue = hasReminderDueToday(SAMPLE_REMINDERS),
  initialView = 'day',
}: RoutinesProps) {
  const [view, setView] = useState<View>(initialView);
  const today = weekdayIndex(now);
  const [selectedDay, setSelectedDay] = useState(today);
  const [quickName, setQuickName] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ step: SampleStep | null } | null>(null);

  const todaySteps = stepsForDay(allSteps, today);
  const progress = dayProgress(todaySteps.filter((s) => done[s.id]).length, todaySteps.length);
  const partNow: RoutinePart = partOfDay(now) === 'morning' ? 'morning' : 'evening';

  function quickAdd(e: FormEvent) {
    e.preventDefault();
    const check = validateNewStep(quickName, allSteps.length, maxSteps);
    if (!check.ok) {
      setQuickError(check.message);
      return;
    }
    onAddStep({ name: check.name, time: 'Any time', part: partNow });
    setQuickName('');
    setQuickError(null);
  }

  // Sample week: days before today complete, today follows her ticks, later days empty.
  const week = WEEKDAYS.map((name, i) => ({
    label: name.charAt(0),
    name,
    fill: i < today ? 1 : i === today ? progress.fraction : 0,
    isToday: i === today,
  }));

  return (
    <Screen withHeader>
      <PageHeader
        title="Routines"
        subtitle={summary(progress.done, progress.total)}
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

      {view === 'day' ? (
        <>
          <ProgressRingCard className="mt-4" done={progress.done} total={progress.total} />
          <Checklist
            steps={todaySteps}
            done={done}
            onToggle={onToggle}
            onOpen={(step) => setSheet({ step })}
          />
          <form onSubmit={quickAdd} className="mt-3" noValidate>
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
              <Button type="submit" disabled={quickName.trim().length === 0} className="min-h-12">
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
          today={today}
          selected={selectedDay}
          onSelect={setSelectedDay}
          steps={allSteps}
          done={done}
          onToggle={onToggle}
          onOpen={(step) => setSheet({ step })}
        />
      )}

      <StepSheet
        key={sheet?.step?.id ?? (sheet ? 'new' : 'closed')}
        open={sheet !== null}
        step={sheet?.step ?? null}
        onClose={() => setSheet(null)}
        validate={(name) => validateNewStep(name, allSteps.length, maxSteps)}
        onSave={(values) => {
          const editing = sheet?.step;
          if (editing) onUpdateStep({ ...editing, name: values.name, time: values.time });
          else onAddStep({ name: values.name, time: values.time, part: partNow });
          setSheet(null);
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
  steps: SampleStep[];
  done: Record<string, boolean>;
  onToggle?: (id: string, next: boolean) => void;
  onOpen?: (step: SampleStep) => void;
  /** Week view, another day: no ticks, a quiet check when that day was complete. */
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
                  data-area={step.area ?? 'other'}
                  className={cn(
                    'h-2.5 w-2.5 shrink-0 rounded-full',
                    AREA_DOT[step.area ?? 'other'],
                  )}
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
                    {PART_LINE[step.part]} · {step.time}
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
                readOnlyDone && (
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
  today,
  selected,
  onSelect,
  steps,
  done,
  onToggle,
  onOpen,
}: {
  week: { label: string; name: string; fill: number; isToday: boolean }[];
  today: number;
  selected: number;
  onSelect: (day: number) => void;
  steps: SampleStep[];
  done: Record<string, boolean>;
  onToggle: (id: string, next: boolean) => void;
  onOpen: (step: SampleStep) => void;
}) {
  const daySteps = stepsForDay(steps, selected);
  const isToday = selected === today;
  return (
    <>
      {/* Bleeds 16 px past the page padding so seven 48 px days fit on a 360 px phone. */}
      <Card className="-mx-4 mt-4 px-0 pt-4 pb-3">
        <div className="mb-3 flex items-baseline justify-between px-5">
          <Eyebrow>This week</Eyebrow>
          <span className="text-[14px] font-semibold text-burgundy">12 day streak</span>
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
        {isToday ? 'Today' : WEEKDAYS[selected]}
      </h2>
      {isToday ? (
        <Checklist steps={daySteps} done={done} onToggle={onToggle} onOpen={onOpen} />
      ) : (
        <Checklist steps={daySteps} done={{}} readOnlyDone={selected < today} />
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
}: {
  open: boolean;
  step: SampleStep | null;
  onClose: () => void;
  validate: (name: string) => ReturnType<typeof validateNewStep>;
  onSave: (values: { name: string; time: string }) => void;
}) {
  const [name, setName] = useState(step?.name ?? '');
  const [time, setTime] = useState('');
  const [schedule, setSchedule] = useState<(typeof SCHEDULES)[number]>('Every day');
  const [error, setError] = useState<string | null>(null);

  function save() {
    // Editing keeps her count the same, so only the name rules apply.
    const check = step ? validateNewStep(name, 0, null) : validate(name);
    if (!check.ok) {
      setError(check.message);
      return;
    }
    onSave({ name: check.name, time: time ? formatTime(time) : (step?.time ?? 'Any time') });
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
              <Chip key={s} selected={schedule === s} onToggle={() => setSchedule(s)}>
                {s}
              </Chip>
            ))}
          </div>
        </div>
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        <Button block onClick={save} disabled={name.trim().length === 0}>
          Save step
        </Button>
      </div>
    </Sheet>
  );
}

/** "21:05" -> "9:05 PM", the way sample steps show their time. */
function formatTime(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  const meridiem = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${meridiem}`;
}
