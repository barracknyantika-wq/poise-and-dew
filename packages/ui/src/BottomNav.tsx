import { m } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from './cn';
import { spring } from './motion';

export interface BottomNavItem<T extends string> {
  id: T;
  label: string;
  icon: (active: boolean) => ReactNode;
}

export interface BottomNavProps<T extends string> {
  items: BottomNavItem<T>[];
  active: T;
  onSelect: (id: T) => void;
}

/**
 * Five tab bottom navigation. The burgundy pill is one shared layout element that
 * glides between tabs on a spring; icons ease to their active state.
 */
export function BottomNav<T extends string>({ items, active, onSelect }: BottomNavProps<T>) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 bg-surface/95 shadow-nav backdrop-blur-md"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2 pt-2 pb-2">
        {items.map((item) => {
          const isActive = item.id === active;
          return (
            <li key={item.id} className="flex-1">
              <button
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelect(item.id)}
                className="flex min-h-14 w-full cursor-pointer flex-col items-center justify-center gap-1"
              >
                <span
                  className={cn(
                    'relative flex h-9 w-14 items-center justify-center transition-colors duration-200',
                    isActive ? 'text-surface' : 'text-muted',
                  )}
                >
                  {isActive && (
                    <m.span
                      layoutId="bottom-nav-pill"
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-burgundy shadow-card"
                      transition={spring}
                    />
                  )}
                  <span className="relative">{item.icon(isActive)}</span>
                </span>
                <span
                  className={cn(
                    'text-[11.5px] leading-none transition-colors duration-200',
                    isActive ? 'font-semibold text-burgundy' : 'text-muted',
                  )}
                >
                  {item.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
