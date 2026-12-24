import { m } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from './cn';
import { DROP_PATH } from './drop-shape';
import { popSpring } from './motion';
import calendarUrl from './icons/calendar.png';
import routinesUrl from './icons/daily-routine.png';
import remindersUrl from './icons/reminder.png';

/** The client's own icon files (docs/design/icons), shipped at 144 px for crisp 3x screens. */
export const CLIENT_ICONS = {
  calendar: calendarUrl,
  routines: routinesUrl,
  reminders: remindersUrl,
} as const;

export interface NavIconProps {
  /** PNG with transparency, used as a CSS mask so the icon takes the current text colour. */
  src: string;
  active?: boolean;
  size?: number;
  className?: string;
}

/** Mask wrapper: idle = muted plum, active = white inside the burgundy pill (via currentColor). */
export function NavIcon({ src, active = false, size = 24, className }: NavIconProps) {
  const mask = `url("${src}")`;
  return (
    <m.span
      aria-hidden="true"
      className={cn('block bg-current', className)}
      style={{
        width: size,
        height: size,
        maskImage: mask,
        WebkitMaskImage: mask,
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
      }}
      initial={false}
      animate={{ scale: active ? 1.08 : 1 }}
      transition={popSpring}
    />
  );
}

/** Two stacked layers: outline (idle) cross-fades to filled (active). Opacity only. */
function OutlineToFilled({
  active,
  size,
  outline,
  filled,
}: {
  active: boolean;
  size: number;
  outline: ReactNode;
  filled: ReactNode;
}) {
  return (
    <m.span
      aria-hidden="true"
      className="relative block"
      style={{ width: size, height: size }}
      initial={false}
      animate={{ scale: active ? 1.08 : 1 }}
      transition={popSpring}
    >
      <m.span
        className="absolute inset-0"
        initial={false}
        animate={{ opacity: active ? 0 : 1 }}
        transition={{ duration: 0.2 }}
      >
        {outline}
      </m.span>
      <m.span
        className="absolute inset-0"
        initial={false}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: 0.2 }}
      >
        {filled}
      </m.span>
    </m.span>
  );
}

/** Today: a dewdrop. */
export function TodayIcon({ active = false, size = 24 }: { active?: boolean; size?: number }) {
  const svg = (fill: boolean) => (
    <svg viewBox="-6 -2 100 116" className="h-full w-full">
      <path
        d={DROP_PATH}
        fill={fill ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="9"
        strokeLinejoin="round"
      />
      <path
        d="M30 70 C30 82 38 90 48 92"
        fill="none"
        stroke={fill ? 'var(--color-burgundy)' : 'currentColor'}
        strokeWidth="8"
        strokeLinecap="round"
      />
    </svg>
  );
  return <OutlineToFilled active={active} size={size} outline={svg(false)} filled={svg(true)} />;
}

/** Me: a simple bust. */
export function MeIcon({ active = false, size = 24 }: { active?: boolean; size?: number }) {
  const svg = (fill: boolean) => (
    <svg viewBox="0 0 24 24" className="h-full w-full">
      <circle
        cx="12"
        cy="8"
        r="4"
        fill={fill ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M4.5 21c.6-4.2 3.7-6.5 7.5-6.5s6.9 2.3 7.5 6.5"
        fill={fill ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
  return <OutlineToFilled active={active} size={size} outline={svg(false)} filled={svg(true)} />;
}
