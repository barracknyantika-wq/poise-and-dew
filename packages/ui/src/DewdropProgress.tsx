import { AnimatePresence, m } from 'motion/react';
import { useState } from 'react';
import { Petal } from './CamelliaMark';
import { cn } from './cn';
import { DROP_PATH, DROP_VIEWBOX, clampFill, dropMaskStyle } from './drop-shape';
import { useReducedMotionSafe } from './motion';

export interface DewdropProgressProps {
  /** 0 (empty) to 1 (full). Values outside are clamped. */
  fill: number;
  /** Width in px; height follows the drop's proportions. */
  size?: number;
  /** Accessible description, e.g. "3 of 4 steps done". */
  label: string;
  className?: string;
}

const WAVE_HEIGHT = 10;
// Two sine periods side by side, so sliding by 50% loops seamlessly.
const WAVE_PATH = 'M0 6 Q11 0 22 6 T44 6 T66 6 T88 6 T110 6 T132 6 T154 6 T176 6 V12 H0 Z';

const PETALS = [
  { x: -46, y: -58, r: -120, tone: 'text-burgundy', delay: 0 },
  { x: 40, y: -70, r: 140, tone: 'text-gold', delay: 0.06 },
  { x: -30, y: -86, r: 80, tone: 'text-rose', delay: 0.12 },
  { x: 54, y: -34, r: -90, tone: 'text-burgundy/70', delay: 0.18 },
  { x: -58, y: -20, r: 160, tone: 'text-gold/80', delay: 0.24 },
] as const;

/**
 * The brand's progress drop. The liquid is an HTML layer masked to the drop shape,
 * so the level (translateY) and the wave (translateX) stay on the compositor.
 * A ripple ring marks each increase; reaching full adds a shimmer and drifting petals.
 * Reduced motion: no wave, ripple, shimmer or petals; the level changes with a fade.
 */
export function DewdropProgress({ fill, size = 88, label, className }: DewdropProgressProps) {
  const reduced = useReducedMotionSafe();
  const value = clampFill(fill);
  const height = Math.round((size * DROP_VIEWBOX.height) / DROP_VIEWBOX.width);
  // Count increases to key the ripple and the celebration. Adjusting state while
  // rendering (guarded by the previous value) is React's pattern for reacting to a prop change.
  const [prevValue, setPrevValue] = useState(value);
  const [ripple, setRipple] = useState(0);
  const [celebrate, setCelebrate] = useState(0);
  if (value !== prevValue) {
    if (value > prevValue) {
      setRipple(ripple + 1);
      if (value >= 1) setCelebrate(celebrate + 1);
    }
    setPrevValue(value);
  }

  // Liquid top travels from below the drop (empty) to just above it (full, wave hidden).
  const liquidY = (1 - value) * (height + WAVE_HEIGHT) - WAVE_HEIGHT;

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      aria-label={label}
      className={cn('relative shrink-0', className)}
      style={{ width: size, height }}
    >
      {/* Ripple ring on each tick */}
      {!reduced && (
        <AnimatePresence>
          {ripple > 0 && (
            <m.span
              key={ripple}
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full border-2 border-burgundy/35"
              style={{ left: '4%', right: '4%', bottom: '0%', height: '70%' }}
              initial={{ scale: 0.85, opacity: 0.7 }}
              animate={{ scale: 1.45, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            />
          )}
        </AnimatePresence>
      )}

      {/* Drop body, masked */}
      <div className="absolute inset-0 overflow-hidden bg-pale-rose" style={dropMaskStyle}>
        <m.div
          aria-hidden="true"
          className="absolute inset-x-0 top-0"
          style={{ height: height + WAVE_HEIGHT }}
          initial={false}
          animate={{ y: liquidY }}
          transition={
            reduced ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 18, mass: 1 }
          }
        >
          {/* Back wave: lighter, slower, for depth */}
          <div className="absolute top-0 left-0 h-3 w-[200%] text-burgundy/45 motion-safe:animate-wave-slow">
            <svg viewBox="0 0 176 12" preserveAspectRatio="none" className="h-full w-full">
              <path d={WAVE_PATH} fill="currentColor" transform="translate(-11 1)" />
            </svg>
          </div>
          {/* Front wave */}
          <div className="absolute top-0.5 left-0 h-3 w-[200%] text-burgundy motion-safe:animate-wave">
            <svg viewBox="0 0 176 12" preserveAspectRatio="none" className="h-full w-full">
              <path d={WAVE_PATH} fill="currentColor" />
            </svg>
          </div>
          <div
            className="absolute inset-x-0 bottom-0 bg-burgundy"
            style={{ top: WAVE_HEIGHT + 1 }}
          />
        </m.div>

        {/* Shimmer sweep when full */}
        {!reduced && (
          <AnimatePresence>
            {celebrate > 0 && value >= 1 && (
              <m.div
                key={celebrate}
                aria-hidden="true"
                className="absolute inset-y-0 w-1/2 -skew-x-12 bg-[image:var(--gradient-shimmer)]"
                initial={{ x: '-120%', opacity: 1 }}
                animate={{ x: '260%', opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.1, ease: [0.4, 0, 0.2, 1], delay: 0.35 }}
              />
            )}
          </AnimatePresence>
        )}
      </div>

      {/* Outline and highlight (static) */}
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${DROP_VIEWBOX.width} ${DROP_VIEWBOX.height}`}
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      >
        <path d={DROP_PATH} fill="none" stroke="var(--color-burgundy)" strokeWidth="2.5" />
        <ellipse cx="25" cy="72" rx="4.5" ry="8" fill="var(--color-surface)" opacity="0.45" />
      </svg>

      {/* Drifting petals at 100% */}
      {!reduced && (
        <AnimatePresence>
          {celebrate > 0 && value >= 1 && (
            <div
              key={celebrate}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
            >
              {PETALS.map((p, i) => (
                <m.span
                  key={i}
                  className={cn('absolute left-1/2 top-1/2 block h-4 w-3.5', p.tone)}
                  initial={{ x: 0, y: 0, rotate: 0, opacity: 0, scale: 0.6 }}
                  animate={{
                    x: [0, p.x * 0.7, p.x],
                    y: [0, p.y, p.y + 40],
                    rotate: [0, p.r * 0.6, p.r],
                    opacity: [0, 1, 0],
                    scale: [0.6, 1, 0.9],
                  }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 2.2,
                    delay: 0.25 + p.delay,
                    ease: 'easeOut',
                    times: [0, 0.45, 1],
                  }}
                >
                  <Petal className="h-full w-full" />
                </m.span>
              ))}
            </div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
