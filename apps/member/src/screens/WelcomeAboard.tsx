import { Stagger, StaggerItem } from '@poise/ui';
import { CalendarDays, Droplet, Leaf, Sparkles, Users } from 'lucide-react';
import type { CSSProperties, FormEvent } from 'react';
import { PrimaryPill } from '../auth/screens/parts';

const TILES = [
  { icon: CalendarDays, label: 'Visits' },
  { icon: Sparkles, label: 'Routines' },
  { icon: Users, label: 'Lounge' },
] as const;

/**
 * Task 1.14: shown once, after her email is verified and before the photo step. A soft rose
 * gradient with a faint leaf, the dewdrop with slow ripples (still rings under reduced motion),
 * a short greeting, three tiles and Let's begin above the safe area. The name arrives already in
 * Title Case (displayName); what she typed is stored unchanged.
 */
export function WelcomeAboard({ name, onBegin }: { name: string | null; onBegin: () => void }) {
  const heading = name ? `Welcome, ${name}.` : 'Welcome.';

  function begin(e: FormEvent) {
    e.preventDefault();
    onBegin();
  }

  return (
    <main
      className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden bg-[linear-gradient(180deg,#F6E4E6_0%,#FBF1EE_48%,#F1DDD9_100%)] px-6"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 1.25rem)' }}
      data-testid="welcome-aboard"
    >
      <Leaf
        aria-hidden="true"
        data-testid="welcome-leaf"
        className="pointer-events-none absolute -top-6 -right-14 h-64 w-64 rotate-[-18deg] text-burgundy opacity-[0.06]"
        strokeWidth={1.2}
      />
      <p className="type-headline text-[19px] tracking-[0.01em] text-burgundy">Poise and Dew</p>

      <form onSubmit={begin} className="relative flex flex-1 flex-col">
        <div className="flex flex-1 flex-col items-center justify-center pb-6 text-center">
          <div className="relative flex h-[148px] w-[148px] items-center justify-center">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                aria-hidden="true"
                data-testid="welcome-ripple"
                className="welcome-ripple absolute inset-0 rounded-full border border-burgundy/25"
                style={{ animationDelay: `${i}s`, '--still': 1.14 + i * 0.16 } as CSSProperties}
              />
            ))}
            <span className="relative flex h-full w-full items-center justify-center rounded-full bg-pale-rose shadow-[0_18px_40px_-22px_rgba(124,58,78,0.55)]">
              <Droplet
                aria-hidden="true"
                className="h-[88px] w-[88px] text-burgundy"
                strokeWidth={1.5}
                fill="color-mix(in srgb, var(--color-burgundy) 10%, transparent)"
              />
            </span>
          </div>

          <h1 className="type-headline mt-9 text-[38px] leading-[1.05] text-plum">{heading}</h1>
          <p className="type-body mt-2 text-muted">Your beauty planner is ready.</p>

          <Stagger as="ul" className="mt-8 grid w-full grid-cols-3 gap-3">
            {TILES.map(({ icon: Icon, label }) => (
              <StaggerItem
                as="li"
                key={label}
                className="flex flex-col items-center gap-2 rounded-[22px] bg-white/70 px-2 py-4 shadow-[0_10px_26px_-18px_rgba(59,34,48,0.45)]"
              >
                <span
                  aria-hidden="true"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-rose text-burgundy"
                >
                  <Icon className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <span className="text-[14.5px] font-semibold text-plum">{label}</span>
              </StaggerItem>
            ))}
          </Stagger>
        </div>

        <div
          className="sticky bottom-0 pt-2"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.25rem)' }}
        >
          <PrimaryPill busy={false}>Let&apos;s begin</PrimaryPill>
        </div>
      </form>
    </main>
  );
}
