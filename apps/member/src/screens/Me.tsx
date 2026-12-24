import { Card, Chip, PressableCard, Stagger, StaggerItem } from '@poise/ui';
import { m } from 'motion/react';
import { SAMPLE_MEMBER } from '../sample/data';
import { Chevron, Eyebrow, Screen } from './parts';

const SETTINGS = [
  { label: 'Payment history' },
  { label: 'Notifications' },
  { label: 'Language', value: 'English' },
  { label: 'Privacy and consent' },
  { label: 'Help and support' },
] as const;

export function Me({
  onOpenMembership,
  onEditAnswers,
}: {
  onOpenMembership: () => void;
  onEditAnswers: () => void;
}) {
  return (
    <Screen>
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-burgundy/15 font-serif text-[30px] text-burgundy"
        >
          {SAMPLE_MEMBER.name.charAt(0)}
        </span>
        <div>
          <h1 className="font-sans text-[21px] font-semibold text-plum">{SAMPLE_MEMBER.name}</h1>
          <p className="text-[14px] text-muted">{SAMPLE_MEMBER.email}</p>
        </div>
      </div>

      <Stagger className="mt-6 space-y-4">
        <StaggerItem>
          <PressableCard
            tone="burgundy"
            onPress={onOpenMembership}
            className="flex items-center justify-between gap-3 px-5 py-4"
            aria-label={`${SAMPLE_MEMBER.plan} plan, renews on ${SAMPLE_MEMBER.renews}. Manage`}
          >
            <span>
              <span className="block text-[12px] font-semibold uppercase tracking-[0.16em] text-surface/85">
                Member plan
              </span>
              <span className="mt-0.5 block text-[17px] font-semibold">
                Renews on {SAMPLE_MEMBER.renews}
              </span>
            </span>
            <span className="inline-flex min-h-10 items-center rounded-full bg-surface px-4 text-[14px] font-semibold text-burgundy">
              Manage
            </span>
          </PressableCard>
        </StaggerItem>

        <StaggerItem>
          <Card className="px-[18px] py-4">
            <Eyebrow>Your beauty profile</Eyebrow>
            <div className="mt-3 flex flex-wrap gap-2">
              {SAMPLE_MEMBER.beautyProfile.map((c) => (
                <Chip key={c}>{c}</Chip>
              ))}
            </div>
            <button
              type="button"
              onClick={onEditAnswers}
              className="mt-1 min-h-11 cursor-pointer text-[15px] font-semibold text-burgundy"
            >
              Edit my answers
            </button>
          </Card>
        </StaggerItem>

        <StaggerItem>
          <ul className="divide-y divide-line border-y border-line">
            {SETTINGS.map((s) => (
              <li key={s.label}>
                <m.button
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-between text-start text-[15.5px] text-plum"
                >
                  <span>{s.label}</span>
                  <span className="flex items-center gap-1 text-[14px] text-muted">
                    {'value' in s && s.value}
                    <Chevron className="h-4 w-4 text-muted/70" />
                  </span>
                </m.button>
              </li>
            ))}
            <li>
              <button
                type="button"
                className="flex min-h-12 w-full cursor-pointer items-center text-start text-[15.5px] text-plum"
              >
                Log out
              </button>
            </li>
          </ul>
        </StaggerItem>
      </Stagger>
    </Screen>
  );
}
