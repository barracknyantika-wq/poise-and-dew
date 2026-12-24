import { animate, m, useMotionValue, useTransform } from 'motion/react';
import { useEffect } from 'react';
import { easeCalm, useReducedMotionSafe } from './motion';

export interface CountUpProps {
  value: number;
  /** Seconds. */
  duration?: number;
  delay?: number;
  className?: string;
}

/**
 * Counts up from 0 to `value`. The number updates through a motion value, so React does not
 * re-render each frame. Screen readers get the final value only. Reduced motion: no count.
 */
export function CountUp({ value, duration = 1.1, delay = 0.25, className }: CountUpProps) {
  const reduced = useReducedMotionSafe();
  const progress = useMotionValue(reduced ? value : 0);
  const text = useTransform(progress, (v) => Math.round(v).toLocaleString('en-KE'));

  useEffect(() => {
    if (reduced) {
      progress.set(value);
      return;
    }
    const controls = animate(progress, value, { duration, delay, ease: easeCalm });
    return () => controls.stop();
  }, [value, reduced, duration, delay, progress]);

  return (
    <span className={className}>
      <m.span aria-hidden="true">{text}</m.span>
      <span className="sr-only">{value.toLocaleString('en-KE')}</span>
    </span>
  );
}
