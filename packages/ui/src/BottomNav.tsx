import { m, type Transition } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from './cn';
import { useReducedMotionSafe } from './motion';

export interface BottomNavItem<T extends string> {
  id: T;
  label: string;
  icon: (active: boolean) => ReactNode;
}

export interface BottomNavProps<T extends string> {
  items: BottomNavItem<T>[];
  active: T;
  onSelect: (id: T) => void;
  /** Slides the bar away (keyboard open, a sheet or a full screen flow). */
  hidden?: boolean;
}

/** Page padding that clears the floating bar: height + offset + 16 px (see tokens.css). */
export const NAV_CLEARANCE = 'var(--nav-clearance)';

const PILL_SPRING: Transition = { type: 'spring', stiffness: 380, damping: 30 };
const INSTANT: Transition = { duration: 0 };

/**
 * Floating five tab navigation (task 1.10): a frosted pill 16 px from the sides and 12 px above
 * the gesture bar. The burgundy pill is one shared layout element that slides between tabs and
 * the active icon lifts 2 px. Reduced motion: instant changes, no slide or lift.
 */
export function BottomNav<T extends string>({
  items,
  active,
  onSelect,
  hidden = false,
}: BottomNavProps<T>) {
  const reduced = useReducedMotionSafe();
  return (
    <m.nav
      aria-label="Main"
      aria-hidden={hidden || undefined}
      inert={hidden}
      data-hidden={hidden ? 'true' : 'false'}
      className="nav-float fixed inset-x-4 z-40 mx-auto max-w-md rounded-[34px]"
      style={{ bottom: 'var(--nav-offset)', height: 'var(--nav-height)' }}
      initial={false}
      animate={hidden ? { y: 140, opacity: 0 } : { y: 0, opacity: 1 }}
      transition={reduced ? INSTANT : { type: 'spring', stiffness: 380, damping: 34 }}
    >
      <ul className="flex h-full items-stretch justify-between px-1.5">
        {items.map((item) => {
          const isActive = item.id === active;
          return (
            <li key={item.id} className="flex-1">
              <m.button
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelect(item.id)}
                whileTap={reduced ? undefined : { scale: 0.94 }}
                className="flex h-full min-h-12 w-full cursor-pointer flex-col items-center justify-center gap-1"
              >
                <span
                  className={cn(
                    'relative flex h-8 w-14 items-center justify-center',
                    isActive ? 'text-surface' : 'text-plum/70',
                  )}
                >
                  {isActive && (
                    <m.span
                      layoutId={reduced ? undefined : 'bottom-nav-pill'}
                      aria-hidden="true"
                      data-testid="nav-pill"
                      className="absolute inset-0 rounded-full bg-burgundy shadow-card"
                      transition={reduced ? INSTANT : PILL_SPRING}
                    />
                  )}
                  <m.span
                    className="relative"
                    data-lift={isActive && !reduced ? 'true' : 'false'}
                    initial={false}
                    animate={{ y: isActive && !reduced ? -2 : 0 }}
                    transition={reduced ? INSTANT : PILL_SPRING}
                  >
                    {item.icon(isActive)}
                  </m.span>
                </span>
                <span
                  className={cn(
                    'text-[11.5px] leading-none',
                    isActive ? 'font-semibold text-burgundy' : 'text-muted',
                  )}
                >
                  {item.label}
                </span>
              </m.button>
            </li>
          );
        })}
      </ul>
    </m.nav>
  );
}
