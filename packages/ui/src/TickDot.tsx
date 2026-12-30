import { AnimatePresence, m } from 'motion/react';
import { Check } from 'lucide-react';
import { popSpring, useReducedMotionSafe } from './motion';

/**
 * The round tick from the design: a 22 px circle with a 1.5 px #B89AA1 outline that fills
 * burgundy with a white tick when on. Visual only (aria-hidden); the control around it
 * (TickCircle or RoundCheck) carries the name and the checked state.
 * On tick the fill pops in, the tick is revealed left to right by a sliding cover and a soft
 * ripple fades out. Reduced motion keeps only the fade.
 */
export function TickDot({ checked }: { checked: boolean }) {
  const reduced = useReducedMotionSafe();
  return (
    <span aria-hidden="true" data-tick-dot="" className="relative block h-[22px] w-[22px] shrink-0">
      <span className="absolute inset-0 rounded-full border-[1.5px] border-tick-border bg-surface" />
      <AnimatePresence initial={false}>
        {checked && (
          <m.span
            key="fill"
            data-tick-on=""
            className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full bg-burgundy"
            initial={reduced ? { opacity: 0 } : { scale: 0.4, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { scale: 1, opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={popSpring}
          >
            <Check className="h-[14px] w-[14px] text-white" strokeWidth={3} />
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
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-burgundy/40"
            initial={{ scale: 1, opacity: 0.8 }}
            animate={{ scale: 2, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        )}
      </AnimatePresence>
    </span>
  );
}
