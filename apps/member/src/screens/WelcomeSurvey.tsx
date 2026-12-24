import { Button, cn, popSpring, useReducedMotionSafe } from '@poise/ui';
import { AnimatePresence, m } from 'motion/react';
import { useState } from 'react';
import { SKIN_OPTIONS, SURVEY_STEPS } from '../sample/data';

const CURRENT = 2; // Skin: "Step 3 of 7", as in the design

/** Static shell of one survey step (task 3.1 builds the full survey). */
export function WelcomeSurvey({
  onSkip,
  onContinue,
}: {
  onSkip: () => void;
  onContinue: () => void;
}) {
  const reduced = useReducedMotionSafe();
  const [choice, setChoice] = useState<string>('combination');
  const total = SURVEY_STEPS.length;

  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 3rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.5rem)',
      }}
    >
      <header className="flex items-center justify-between">
        <span className="font-serif text-[26px] text-burgundy">Poise and Dew</span>
        <button
          type="button"
          onClick={onSkip}
          className="min-h-11 cursor-pointer px-2 text-[15px] text-muted"
        >
          Skip
        </button>
      </header>

      <ol
        className="-mx-6 mt-4 flex gap-2 overflow-x-auto px-6 pb-1 [scrollbar-width:none]"
        aria-label="Survey steps"
      >
        {SURVEY_STEPS.map((s, i) => (
          <li
            key={s}
            aria-current={i === CURRENT ? 'step' : undefined}
            className={cn(
              'shrink-0 rounded-full border px-3.5 py-1.5 text-[12.5px]',
              i === CURRENT
                ? 'border-burgundy bg-burgundy font-semibold text-surface'
                : 'border-line bg-surface text-plum',
            )}
          >
            {s}
          </li>
        ))}
      </ol>

      <p className="mt-6 text-[12px] font-semibold uppercase tracking-[0.16em] text-muted">
        Step {CURRENT + 1} of {total}
      </p>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <m.div
          className="h-full origin-left rounded-full bg-burgundy"
          initial={reduced ? false : { scaleX: CURRENT / total }}
          animate={{ scaleX: (CURRENT + 1) / total }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        />
      </div>

      <h1 className="mt-6 text-[34px] leading-[1.1] text-burgundy">
        How would you describe your skin?
      </h1>
      <p className="mt-2 text-[15px] text-muted">
        We use this to build your starter routine. You can change it any time.
      </p>

      <div role="radiogroup" aria-label="Skin type" className="mt-5 space-y-3">
        {SKIN_OPTIONS.map((opt) => {
          const selected = choice === opt.value;
          return (
            <m.button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setChoice(opt.value)}
              whileTap={{ scale: 0.98 }}
              className="relative flex min-h-16 w-full cursor-pointer items-center gap-3 overflow-hidden rounded-[var(--radius-field)] border border-line bg-surface px-4 py-3 text-start shadow-card"
            >
              <m.span
                aria-hidden="true"
                className="absolute inset-0 rounded-[var(--radius-field)] border-[1.5px] border-burgundy bg-pale-rose"
                initial={false}
                animate={{ opacity: selected ? 1 : 0 }}
                transition={{ duration: 0.2 }}
              />
              <span className="relative min-w-0 flex-1">
                <span className="block text-[16px] font-semibold text-plum">{opt.label}</span>
                <span className="block text-[13px] text-muted">{opt.detail}</span>
              </span>
              <span
                aria-hidden="true"
                className="relative block h-6 w-6 shrink-0 rounded-full border-[1.5px] border-muted/50"
              >
                <AnimatePresence initial={false}>
                  {selected && (
                    <m.span
                      className="absolute -inset-[1.5px] flex items-center justify-center rounded-full bg-burgundy"
                      initial={reduced ? { opacity: 0 } : { scale: 0.3, opacity: 0 }}
                      animate={reduced ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                      exit={{ opacity: 0, transition: { duration: 0.12 } }}
                      transition={popSpring}
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                        <path
                          d="M6.5 12.5l3.5 3.5 7.5-8"
                          stroke="var(--color-surface)"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </m.span>
                  )}
                </AnimatePresence>
              </span>
            </m.button>
          );
        })}
      </div>

      <div className="flex-1" />
      <Button block className="mt-6 min-h-14" onClick={onContinue}>
        Continue
      </Button>
    </div>
  );
}
