import { Stagger, StaggerItem } from '@poise/ui';
import { Bell, CalendarDays, Droplets, ShieldCheck, Sparkles, Users } from 'lucide-react';
import type { FormEvent } from 'react';
import { PrimaryPill } from '../auth/screens/parts';

const ROWS = [
  {
    icon: CalendarDays,
    title: 'Plan your visits',
    line: 'Keep salon, nail and skin appointments in one calendar.',
  },
  {
    icon: Droplets,
    title: 'Build daily routines',
    line: 'Tick off each step and collect dewdrops.',
  },
  {
    icon: Bell,
    title: 'Reminders that find you',
    line: 'Get a nudge when a visit or a step is due.',
  },
  {
    icon: Sparkles,
    title: 'Suggestions that fit you',
    line: 'A short survey about your skin, hair and nails shapes what we suggest.',
  },
  {
    icon: Users,
    title: 'The Lounge',
    line: 'Share tips with other members under a nickname. Member plan.',
  },
  {
    icon: ShieldCheck,
    title: 'Care, just for you',
    line: 'Keep hospital and dermatologist appointments private. Pro plan.',
  },
] as const;

/**
 * Task 1.11: shown once, after her email is verified and before survey step 1 (replaces the
 * analytics question). A frosted blush sheet over the soft rose backdrop, like Sign up.
 */
export function WelcomeAboard({ name, onBegin }: { name: string | null; onBegin: () => void }) {
  const heading = name ? `Welcome to Poise and Dew, ${name}.` : 'Welcome to Poise and Dew.';

  function begin(e: FormEvent) {
    e.preventDefault();
    onBegin();
  }

  return (
    <main
      className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-4"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 1.25rem)' }}
      data-testid="welcome-aboard"
    >
      <p className="type-headline ps-3 text-[19px] tracking-[0.01em] text-burgundy">
        Poise and Dew
      </p>
      <form
        onSubmit={begin}
        className="relative mt-4 flex flex-1 flex-col rounded-t-[28px] border border-line/70 border-b-0 bg-blush px-6 pt-7 shadow-[0_-14px_36px_-20px_rgba(59,34,48,0.35)] supports-[backdrop-filter]:bg-[rgba(251,241,238,0.9)] supports-[backdrop-filter]:backdrop-blur-xl"
      >
        <h1 className="type-headline text-[32px] leading-[1.08] text-plum">{heading}</h1>
        <p className="type-body mt-2 text-muted">
          Your personal beauty planner. Here is what you can do.
        </p>

        <Stagger as="ul" className="mt-6 space-y-4">
          {ROWS.map(({ icon: Icon, title, line }) => (
            <StaggerItem as="li" key={title} className="flex items-start gap-3.5">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose text-burgundy"
              >
                <Icon className="h-5 w-5" strokeWidth={1.8} />
              </span>
              <span className="min-w-0 pt-0.5">
                <span className="block text-[15.5px] leading-snug font-semibold text-plum">
                  {title}
                </span>
                <span className="block text-[14px] leading-snug text-muted">{line}</span>
              </span>
            </StaggerItem>
          ))}
        </Stagger>

        <p className="type-meta mt-6 text-muted">
          Free on Essential. You can upgrade any time, and change your reminders and privacy choices
          in Me.
        </p>

        <div
          className="sticky bottom-0 -mx-6 mt-auto bg-blush px-6 pt-4 supports-[backdrop-filter]:bg-[rgba(251,241,238,0.96)]"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}
        >
          <PrimaryPill busy={false}>Let&apos;s begin</PrimaryPill>
        </div>
      </form>
    </main>
  );
}
