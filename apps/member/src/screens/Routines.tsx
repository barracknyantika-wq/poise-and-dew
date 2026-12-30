import { dayProgress } from '@poise/shared';
import {
  Button,
  Card,
  Chip,
  DewdropWeek,
  HeaderBell,
  PageHeader,
  ProgressRing,
  Segmented,
  Sheet,
  Stagger,
  StaggerItem,
  TickCircle,
  useReducedMotionSafe,
} from '@poise/ui';
import { AnimatePresence, m } from 'motion/react';
import { useState } from 'react';
import {
  SAMPLE_REMINDERS,
  SAMPLE_STEPS,
  hasReminderDueToday,
  type RoutinePart,
  type SampleStep,
} from '../sample/data';
import { Eyebrow, Screen, TextField } from './parts';

const PARTS: { value: RoutinePart; label: string }[] = [
  { value: 'morning', label: 'Morning' },
  { value: 'evening', label: 'Evening' },
  { value: 'weekly', label: 'Weekly' },
];
const ORDER: RoutinePart[] = ['morning', 'evening', 'weekly'];
const SCHEDULES = ['Every day', 'Every other day', 'Chosen days'] as const;
/** "3 of 4 done this morning": the header line for the selected part. */
const WHEN: Record<RoutinePart, string> = {
  morning: 'this morning',
  evening: 'this evening',
  weekly: 'this week',
};
const routineSummary = (done: number, total: number, part: RoutinePart) =>
  total === 0 ? `No steps ${WHEN[part]} yet` : `${done} of ${total} done ${WHEN[part]}`;

export interface RoutinesProps {
  done: Record<string, boolean>;
  onToggle: (id: string, next: boolean) => void;
  initialPart?: RoutinePart;
  /** Her steps (sample steps plus any added from For you, until Phase 3). */
  steps?: SampleStep[];
  /** Opens Reminders (the bell). */
  onOpenReminders?: () => void;
  /** Shows the bell's dot. */
  reminderDue?: boolean;
}

export function Routines({
  done,
  onToggle,
  initialPart = 'morning',
  steps: allSteps = SAMPLE_STEPS,
  onOpenReminders = () => {},
  reminderDue = hasReminderDueToday(SAMPLE_REMINDERS),
}: RoutinesProps) {
  const reduced = useReducedMotionSafe();
  const [part, setPart] = useState<RoutinePart>(initialPart);
  const [direction, setDirection] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [schedule, setSchedule] = useState<(typeof SCHEDULES)[number]>('Every day');

  const steps = allSteps.filter((s) => s.part === part);
  const progress = dayProgress(steps.filter((s) => done[s.id]).length, steps.length);
  const morning = allSteps.filter((s) => s.part === 'morning');
  const todayFill = dayProgress(morning.filter((s) => done[s.id]).length, morning.length).fraction;

  // Sample week: Monday complete, today (Tuesday) follows the morning ticks.
  const week = [
    { label: 'M', name: 'Monday', fill: 1 },
    { label: 'T', name: 'Tuesday', fill: todayFill, isToday: true },
    { label: 'W', name: 'Wednesday', fill: 0 },
    { label: 'T', name: 'Thursday', fill: 0 },
    { label: 'F', name: 'Friday', fill: 0 },
    { label: 'S', name: 'Saturday', fill: 0 },
    { label: 'S', name: 'Sunday', fill: 0 },
  ];

  function choosePart(next: RoutinePart) {
    setDirection(ORDER.indexOf(next) > ORDER.indexOf(part) ? 1 : -1);
    setPart(next);
  }

  return (
    <Screen withHeader>
      <PageHeader
        title="Routines"
        subtitle={routineSummary(progress.done, progress.total, part)}
        actions={
          <>
            <ProgressRing
              done={progress.done}
              total={progress.total}
              label={routineSummary(progress.done, progress.total, part)}
            />
            <HeaderBell due={reminderDue} onPress={onOpenReminders} />
          </>
        }
      />
      <Segmented
        label="Routine time"
        options={PARTS}
        value={part}
        onChange={choosePart}
        className="mt-2"
      />

      <Card className="mt-4 px-5 pt-4 pb-3">
        <div className="mb-3 flex items-baseline justify-between">
          <Eyebrow>This week</Eyebrow>
          <span className="text-[14px] font-semibold text-burgundy">12 day streak</span>
        </div>
        <DewdropWeek days={week} />
      </Card>

      <div className="mt-6 mb-2 flex items-baseline justify-between">
        <Eyebrow>Skin care</Eyebrow>
        <span className="text-[14px] text-muted" aria-live="polite">
          {progress.done} of {progress.total} done
        </span>
      </div>

      <AnimatePresence mode="wait" initial={false} custom={direction}>
        <m.div
          key={part}
          initial={reduced ? { opacity: 0 } : { opacity: 0, x: direction * 32 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, x: direction * -32 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <Stagger className="space-y-3">
            {steps.map((step) => {
              const isDone = Boolean(done[step.id]);
              return (
                <StaggerItem key={step.id}>
                  <Card className="flex items-center gap-2 py-2 ps-2 pe-4">
                    <TickCircle
                      checked={isDone}
                      onChange={(next) => onToggle(step.id, next)}
                      label={step.name}
                    />
                    <m.div
                      className="min-w-0 flex-1"
                      animate={{ opacity: isDone ? 0.85 : 1 }}
                      transition={{ duration: 0.3 }}
                    >
                      <p className="text-[15.5px] font-semibold text-plum">{step.name}</p>
                      <p className="text-[13px] text-muted">{step.detail}</p>
                    </m.div>
                    <span className="rounded-full bg-pale-rose px-3 py-1 text-[12.5px] font-semibold text-burgundy">
                      {step.time}
                    </span>
                  </Card>
                </StaggerItem>
              );
            })}
          </Stagger>
        </m.div>
      </AnimatePresence>

      <Button variant="dashed" block className="mt-3 min-h-14" onClick={() => setSheetOpen(true)}>
        Add a step
      </Button>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Add a step">
        <div className="space-y-4">
          <TextField label="Step" placeholder="Vitamin C serum" />
          <TextField label="Reminder time" type="time" />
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
          <Button block onClick={() => setSheetOpen(false)}>
            Save step
          </Button>
        </div>
      </Sheet>
    </Screen>
  );
}
