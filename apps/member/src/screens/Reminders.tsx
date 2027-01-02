import { dayKey, toTimeInZone, type Step, type UpcomingReminder, type Visit } from '@poise/shared';
import { Card, Stagger, StaggerItem, Switch, cn } from '@poise/ui';
import { useState } from 'react';
import type { PlannerStatus } from '../planner/PlannerProvider';
import { formatTime } from '../planner/view';
import { SAMPLE_REMINDER_PREFS } from '../sample/data';
import { BackButton, Eyebrow, KIND_DOT, Screen, ScreenTitle } from './parts';
import { EmptyLine, ListSkeleton, RetryError } from './states';

export interface RemindersProps {
  onBack: () => void;
  now: Date;
  /** Her pending reminder rows, soonest first (written by the server). */
  reminders: UpcomingReminder[];
  visits: Visit[];
  steps: Step[];
  timezone: string;
  status?: PlannerStatus;
  onRetry?: () => void;
}

function beforeLabel(minutes: number): string {
  if (minutes <= 0) return 'at the time';
  if (minutes % 1440 === 0)
    return minutes === 1440 ? '1 day before' : `${minutes / 1440} days before`;
  if (minutes % 60 === 0) return minutes === 60 ? '1 hour before' : `${minutes / 60} hours before`;
  return `${minutes} minutes before`;
}

function dayLabel(key: string, today: string, tomorrow: string): string {
  if (key === today) return 'Today';
  if (key === tomorrow) return 'Tomorrow';
  return new Date(`${key}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

interface Row {
  id: string;
  kind: 'visit' | 'routine';
  title: string;
  when: string;
}

/** Each reminder row as a line: what it is for, and when it arrives. */
function rowsFor(p: RemindersProps): Row[] {
  const today = dayKey(p.now, p.timezone);
  const tomorrow = dayKey(new Date(p.now.getTime() + 86_400_000), p.timezone);
  return p.reminders.flatMap((r): Row[] => {
    const fire = new Date(r.fireAt);
    const day = dayLabel(dayKey(fire, p.timezone), today, tomorrow);
    if (r.targetType === 'visit') {
      const v = p.visits.find((x) => x.id === r.targetId);
      if (!v) return [];
      const minutes = Math.round((new Date(v.startsAt).getTime() - fire.getTime()) / 60_000);
      const visitDay = dayLabel(dayKey(new Date(v.startsAt), p.timezone), today, tomorrow);
      return [
        { id: r.id, kind: 'visit', title: v.service, when: `${visitDay}, ${beforeLabel(minutes)}` },
      ];
    }
    if (r.targetType === 'routine_step') {
      const s = p.steps.find((x) => x.id === r.targetId);
      if (!s) return [];
      const time = formatTime(toTimeInZone(fire, p.timezone));
      return [{ id: r.id, kind: 'routine', title: s.name, when: `${day}, ${time}` }];
    }
    return [];
  });
}

/** Reminders, opened from the bell on Today. */
export function Reminders(props: RemindersProps) {
  const { onBack, status = 'ready', onRetry = () => {} } = props;
  const rows = rowsFor(props);
  const [prefs, setPrefs] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SAMPLE_REMINDER_PREFS.map((p) => [p.id, p.on])),
  );

  return (
    <Screen>
      <BackButton label="Today" onClick={onBack} />
      <ScreenTitle>Reminders</ScreenTitle>
      <p className="mt-2 text-[14.5px] text-muted">
        Push reminders arrive even when the app is closed.
      </p>

      <Eyebrow className="mt-6 mb-2">Coming up</Eyebrow>
      {status === 'loading' && <ListSkeleton label="Loading your reminders" rows={2} />}
      {status === 'error' && <RetryError onRetry={onRetry} />}
      {status === 'ready' && rows.length === 0 && (
        <EmptyLine
          title="Nothing coming up"
          body="Reminders for your visits and steps show here."
        />
      )}
      {status === 'ready' && rows.length > 0 && (
        <Stagger as="ul" className="space-y-2.5">
          {rows.map((r) => (
            <StaggerItem as="li" key={r.id}>
              <Card className="flex min-h-14 items-center gap-3 py-2 ps-5 pe-4">
                <span
                  aria-hidden="true"
                  className={cn('h-2 w-2 shrink-0 rounded-full', KIND_DOT[r.kind])}
                />
                <div className="min-w-0 flex-1 py-1.5">
                  <p className="text-[15.5px] font-semibold text-plum">{r.title}</p>
                  <p className="text-[13px] text-muted">{r.when}</p>
                </div>
              </Card>
            </StaggerItem>
          ))}
        </Stagger>
      )}

      <Eyebrow className="mt-6 mb-2">How you are reminded</Eyebrow>
      <Card className="px-5 py-1">
        <ul className="divide-y divide-line">
          {SAMPLE_REMINDER_PREFS.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1 py-1">
                <p className="text-[15.5px] font-semibold text-plum">{p.title}</p>
                <p className="text-[13px] text-muted">{p.detail}</p>
              </div>
              <Switch
                checked={Boolean(prefs[p.id])}
                onChange={(next) => setPrefs((s) => ({ ...s, [p.id]: next }))}
                label={p.title}
                className="-me-2"
              />
            </li>
          ))}
        </ul>
      </Card>
    </Screen>
  );
}
