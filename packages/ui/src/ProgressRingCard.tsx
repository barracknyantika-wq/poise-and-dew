import { m } from 'motion/react';
import { Card } from './Card';
import { DewdropMark } from './DewdropMark';
import { cn } from './cn';
import { useReducedMotionSafe } from './motion';

export interface ProgressRingCardProps {
  done: number;
  total: number;
  className?: string;
}

const SIZE = 160;
const STROKE = 12;

/**
 * The Routines Day card (task 1.12): a 160 px ring, burgundy on a pale rose track, with the
 * number of steps left in the middle. When every step is done the centre becomes the dewdrop
 * with "All done"; with no steps at all it says so. Reduced motion fades instead of drawing.
 */
export function ProgressRingCard({ done, total, className }: ProgressRingCardProps) {
  const reduced = useReducedMotionSafe();
  const share = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
  const left = Math.max(0, total - done);
  const allDone = total > 0 && left === 0;
  const r = (SIZE - STROKE) / 2;
  const label =
    total === 0
      ? 'No steps today yet'
      : allDone
        ? `All ${total} steps done today`
        : `${done} of ${total} done, ${left} left today`;

  return (
    <Card className={cn('flex flex-col items-center px-5 py-6', className)}>
      <div
        role="img"
        aria-label={label}
        data-testid="ring-card"
        data-share={share.toFixed(2)}
        className="relative"
        style={{ width: SIZE, height: SIZE }}
      >
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={r}
            fill="none"
            stroke="var(--color-pale-rose)"
            strokeWidth={STROKE}
          />
          {share > 0 && (
            <m.circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={r}
              fill="none"
              stroke="var(--color-burgundy)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              initial={reduced ? { opacity: 0, pathLength: share } : { pathLength: 0 }}
              animate={{ opacity: 1, pathLength: share }}
              transition={{ duration: reduced ? 0.2 : 0.7, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </svg>
        <div
          aria-hidden="true"
          className="absolute inset-0 flex flex-col items-center justify-center text-center"
        >
          {allDone ? (
            <>
              <DewdropMark className="h-12 w-10" />
              <span className="mt-1 font-display text-[22px] font-semibold text-burgundy">
                All done
              </span>
            </>
          ) : (
            <>
              <span className="font-display text-[44px] leading-none font-semibold text-burgundy">
                {left}
              </span>
              <span className="mt-1 text-[13px] text-muted">
                {total === 0 ? 'No steps today yet' : 'left today'}
              </span>
            </>
          )}
        </div>
      </div>
      <p className="mt-4 text-[14px] text-muted" aria-live="polite">
        {total === 0
          ? 'Add a step below to start your day.'
          : allDone
            ? 'Lovely. You are glowing today.'
            : `${done} of ${total} done`}
      </p>
    </Card>
  );
}
