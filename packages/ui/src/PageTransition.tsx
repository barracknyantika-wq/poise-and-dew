import { m, type Variants } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from './cn';
import { easeCalm, useReducedMotionSafe } from './motion';

/** Soft fade and slide for a screen entering/leaving (use inside AnimatePresence). */
export function PageTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  return (
    <m.div
      className={cn('min-h-full', className)}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: easeCalm }}
    >
      {children}
    </m.div>
  );
}

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.04 } },
};
const item: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.36, ease: easeCalm } },
};
const itemReduced: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2 } },
};

/** Children wrapped in <StaggerItem> fade up one after another on first render only. */
export function Stagger({
  children,
  className,
  as = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'ul';
}) {
  const Comp = as === 'ul' ? m.ul : m.div;
  return (
    <Comp className={className} variants={container} initial="hidden" animate="show">
      {children}
    </Comp>
  );
}

export function StaggerItem({
  children,
  className,
  as = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'li';
}) {
  const reduced = useReducedMotionSafe();
  const Comp = as === 'li' ? m.li : m.div;
  return (
    <Comp className={className} variants={reduced ? itemReduced : item}>
      {children}
    </Comp>
  );
}
