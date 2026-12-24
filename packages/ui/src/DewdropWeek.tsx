import { m } from 'motion/react';
import { cn } from './cn';
import { DROP_PATH, DROP_VIEWBOX, clampFill, dropMaskStyle } from './drop-shape';

export interface DewdropWeekDay {
  /** Short label, e.g. "M". */
  label: string;
  /** Accessible name, e.g. "Monday". */
  name: string;
  fill: number;
  isToday?: boolean;
}

/** Seven small drops for the week streak. Levels animate with translateY only. */
export function DewdropWeek({ days, className }: { days: DewdropWeekDay[]; className?: string }) {
  const w = 22;
  const h = Math.round((w * DROP_VIEWBOX.height) / DROP_VIEWBOX.width);
  return (
    <ol className={cn('flex justify-between', className)} aria-label="This week">
      {days.map((d) => {
        const value = clampFill(d.fill);
        const status = value >= 1 ? 'all done' : value > 0 ? 'partly done' : 'not started';
        return (
          <li
            key={d.name}
            className="flex flex-col items-center gap-1.5"
            aria-label={`${d.name}: ${status}`}
          >
            <span className="relative block" style={{ width: w, height: h }}>
              <span className="absolute inset-0 overflow-hidden bg-pale-rose" style={dropMaskStyle}>
                <m.span
                  className="absolute inset-0 bg-burgundy"
                  initial={false}
                  animate={{ y: `${(1 - value) * 100}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                />
              </span>
              <svg
                aria-hidden="true"
                viewBox={`0 0 ${DROP_VIEWBOX.width} ${DROP_VIEWBOX.height}`}
                className="absolute inset-0 h-full w-full overflow-visible"
              >
                <path
                  d={DROP_PATH}
                  fill="none"
                  stroke="var(--color-burgundy)"
                  strokeWidth="5"
                  opacity={0.8}
                />
                {value > 0 && (
                  <ellipse
                    cx="26"
                    cy="70"
                    rx="6"
                    ry="11"
                    fill="var(--color-surface)"
                    opacity="0.45"
                  />
                )}
              </svg>
            </span>
            <span
              className={cn(
                'text-[11px] font-semibold',
                d.isToday ? 'text-burgundy' : 'text-muted',
              )}
            >
              {d.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
