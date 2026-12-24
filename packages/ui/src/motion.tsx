import { LazyMotion, MotionConfig, useReducedMotion, type Transition } from 'motion/react';
import type { ReactNode } from 'react';

/** The house spring: soft, settles quickly, no wobble you notice. */
export const spring: Transition = { type: 'spring', stiffness: 420, damping: 36, mass: 0.9 };
/** A bouncier spring for small things that "pop" (dots, chips, ticks). */
export const popSpring: Transition = { type: 'spring', stiffness: 520, damping: 22, mass: 0.7 };
/** Calm ease for fades and page transitions. */
export const easeCalm = [0.22, 1, 0.36, 1] as const;
export const fade: Transition = { duration: 0.24, ease: easeCalm };

const loadFeatures = () => import('./motion-features').then((mod) => mod.default);

/**
 * Wrap the app once. MotionConfig "user" makes every motion component honour
 * prefers-reduced-motion (transforms are skipped, opacity still fades).
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={spring}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

/** True when the person prefers reduced motion (false during SSR/tests without matchMedia). */
export function useReducedMotionSafe(): boolean {
  return useReducedMotion() ?? false;
}
