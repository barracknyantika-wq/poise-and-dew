import { AnimatePresence, m } from 'motion/react';
import { popSpring, useReducedMotionSafe } from './motion';
import { cn } from './cn';

export interface TickCircleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name, e.g. "SPF 30+". */
  label: string;
  className?: string;
}

/**
 * Round check used for routine steps. On tick: the fill pops in, the check is
 * revealed left to right by a sliding cover (transform only), and a soft ripple
 * ring expands and fades.
 */
export function TickCircle({ checked, onChange, label, className }: TickCircleProps) {
  const reduced = useReducedMotionSafe();
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center',
        className,
      )}
    >
      <span className="relative block h-7 w-7">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full border-[1.5px] border-muted/50"
        />
        <AnimatePresence initial={false}>
          {checked && (
            <m.span
              key="fill"
              aria-hidden="true"
              className="absolute inset-0 overflow-hidden rounded-full bg-burgundy"
              initial={reduced ? { opacity: 0 } : { scale: 0.4, opacity: 0 }}
              animate={reduced ? { opacity: 1 } : { scale: 1, opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={popSpring}
            >
              <svg viewBox="0 0 28 28" className="absolute inset-0 h-full w-full" fill="none">
                <path
                  d="M8.5 14.5l3.6 3.6 7.4-8"
                  stroke="var(--color-surface)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {!reduced && (
                <m.span
                  className="absolute inset-0 bg-burgundy"
                  initial={{ x: '0%' }}
                  animate={{ x: '105%' }}
                  transition={{ duration: 0.28, delay: 0.08, ease: [0.4, 0, 0.2, 1] }}
                />
              )}
            </m.span>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {checked && !reduced && (
            <m.span
              key="ripple"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full border-2 border-burgundy/40"
              initial={{ scale: 1, opacity: 0.8 }}
              animate={{ scale: 2, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            />
          )}
        </AnimatePresence>
      </span>
    </button>
  );
}
