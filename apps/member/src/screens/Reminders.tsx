import { Card, Stagger, StaggerItem, Switch, cn } from '@poise/ui';
import { useState } from 'react';
import { SAMPLE_REMINDER_PREFS, SAMPLE_REMINDERS } from '../sample/data';
import { BackButton, Eyebrow, KIND_DOT, Screen, ScreenTitle } from './parts';

/** Reminders, opened from the bell on Today. */
export function Reminders({ onBack }: { onBack: () => void }) {
  const [upcoming, setUpcoming] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(SAMPLE_REMINDERS.map((r) => [r.id, r.on])),
  );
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
      <Stagger as="ul" className="space-y-2.5">
        {SAMPLE_REMINDERS.map((r) => (
          <StaggerItem as="li" key={r.id}>
            <Card className="flex items-center gap-3 py-2 ps-5 pe-2">
              <span
                aria-hidden="true"
                className={cn('h-2 w-2 shrink-0 rounded-full', KIND_DOT[r.kind])}
              />
              <div className="min-w-0 flex-1 py-1.5">
                <p className="text-[15.5px] font-semibold text-plum">{r.title}</p>
                <p className="text-[13px] text-muted">{r.when}</p>
              </div>
              <Switch
                checked={Boolean(upcoming[r.id])}
                onChange={(next) => setUpcoming((s) => ({ ...s, [r.id]: next }))}
                label={`${r.title} reminder`}
              />
            </Card>
          </StaggerItem>
        ))}
      </Stagger>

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
