import { Droplet, User } from 'lucide-react';
import { m } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from './cn';
import { popSpring } from './motion';
import calendarUrl from './icons/calendar.png';
import routinesUrl from './icons/daily-routine.png';
import communityUrl from './icons/community.png';
import remindersUrl from './icons/reminder.png';

/** The client's own icon files (docs/design/icons), shipped at 144 px for crisp 3x screens. */
export const CLIENT_ICONS = {
  calendar: calendarUrl,
  routines: routinesUrl,
  reminders: remindersUrl,
  /** The client's community icon (docs/design/assets/community.png), shipped at 112 px. */
  community: communityUrl,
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

/** Today: a dewdrop (lucide Droplet). */
export function TodayIcon({ active = false, size = 24 }: { active?: boolean; size?: number }) {
  const icon = (fill: boolean) => (
    <Droplet className="h-full w-full" strokeWidth={2.2} fill={fill ? 'currentColor' : 'none'} />
  );
  return <OutlineToFilled active={active} size={size} outline={icon(false)} filled={icon(true)} />;
}

/** Me: a bust (lucide User). */
export function MeIcon({ active = false, size = 24 }: { active?: boolean; size?: number }) {
  const icon = (fill: boolean) => (
    <User className="h-full w-full" strokeWidth={2.2} fill={fill ? 'currentColor' : 'none'} />
  );
  return <OutlineToFilled active={active} size={size} outline={icon(false)} filled={icon(true)} />;
}
