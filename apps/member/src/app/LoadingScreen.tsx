import { DROP_PATH, DROP_VIEWBOX, useReducedMotionSafe } from '@poise/ui';
import { m } from 'motion/react';
import { useEffect } from 'react';
import { EXIT_MS, useSplashPhase } from './splash';

type ArtMode = 'static' | 'intro' | 'hold';

const fallEase = [0.55, 0, 0.9, 0.35] as const; // accelerating, like gravity
const calm = [0.22, 1, 0.36, 1] as const;

function Ring({
  rx,
  ry,
  strokeOpacity,
  strokeWidth,
  settle,
  delay,
  mode,
}: {
  rx: number;
  ry: number;
  strokeOpacity: number;
  strokeWidth: number;
  settle: number;
  delay: number;
  mode: ArtMode;
}) {
  const w = rx * 2 + 4;
  const h = ry * 2 + 4;
  return (
    <m.div
      className="absolute left-1/2 top-1/2"
      style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2 }}
      initial={mode === 'static' ? false : { scale: 0.25, opacity: 0 }}
      animate={
        mode === 'hold'
          ? { scale: 1, opacity: [settle, settle * 0.45, settle] }
          : { scale: 1, opacity: settle }
      }
      transition={
        mode === 'hold'
          ? { opacity: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } }
          : {
              scale: { delay, duration: 1.1, ease: calm },
              opacity: { delay, duration: 1.1, times: [0, 0.35, 1], ease: 'easeOut' },
            }
      }
    >
      <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full overflow-visible">
        <ellipse
          cx={w / 2}
          cy={h / 2}
          rx={rx}
          ry={ry}
          fill="none"
          stroke="var(--color-burgundy)"
          strokeOpacity={strokeOpacity}
          strokeWidth={strokeWidth}
        />
      </svg>
    </m.div>
  );
}

/**
 * The loading screen artwork. "static" is the final frame (reduced motion and the design
 * screenshot), "intro" plays the fall, landing, ripples and wordmark once, "hold" keeps a calm
 * idle loop (dots and rings) while the app finishes getting ready. Transform and opacity only.
 */
export function SplashArt({ mode }: { mode: ArtMode }) {
  const animated = mode !== 'static';
  const dots = [0.3, 0.55, 1];

  return (
    <div
      className="relative flex min-h-dvh flex-col items-center justify-center bg-[linear-gradient(180deg,var(--color-blush)_0%,var(--color-blush)_40%,var(--color-rose)_100%)] px-6"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <div className="relative flex flex-col items-center" aria-hidden="true">
        {/* The drop: falls, then squashes as it lands (origin at its base) */}
        <m.div
          initial={animated ? { y: -240, opacity: 0 } : false}
          animate={{ y: 0, opacity: 1 }}
          transition={{
            y: { duration: 0.9, ease: fallEase },
            opacity: { duration: 0.25 },
          }}
          className="relative z-10"
        >
          <m.div
            style={{ originY: 1 }}
            initial={false}
            animate={
              animated
                ? { scaleY: [1, 0.8, 1.06, 1], scaleX: [1, 1.14, 0.96, 1] }
                : { scaleY: 1, scaleX: 1 }
            }
            transition={{ delay: 0.88, duration: 0.5, times: [0, 0.3, 0.7, 1], ease: 'easeOut' }}
          >
            <svg
              viewBox={`0 0 ${DROP_VIEWBOX.width} ${DROP_VIEWBOX.height}`}
              className="h-28 w-[88px]"
            >
              <defs>
                <linearGradient id="loading-drop" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-burgundy)" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="var(--color-burgundy)" />
                </linearGradient>
              </defs>
              <path d={DROP_PATH} fill="url(#loading-drop)" />
              <ellipse cx="30" cy="70" rx="4" ry="9" fill="var(--color-surface)" opacity="0.4" />
            </svg>
          </m.div>
        </m.div>

        {/* Landing point and two ripple rings */}
        <div className="relative -mt-4 h-[60px] w-[220px]">
          <Ring
            rx={108}
            ry={26}
            strokeOpacity={1}
            strokeWidth={1.5}
            settle={0.18}
            delay={1.2}
            mode={mode}
          />
          <Ring
            rx={70}
            ry={16}
            strokeOpacity={1}
            strokeWidth={1.5}
            settle={0.35}
            delay={1.0}
            mode={mode}
          />
          <m.div
            className="absolute left-1/2 top-1/2 h-5 w-[68px] -translate-x-1/2 -translate-y-1/2"
            initial={animated ? { scale: 0.2, opacity: 0 } : false}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.9, duration: 0.35, ease: calm }}
          >
            <svg viewBox="0 0 68 20" className="h-full w-full overflow-visible">
              <ellipse
                cx="34"
                cy="10"
                rx="32"
                ry="8"
                fill="none"
                stroke="var(--color-burgundy)"
                strokeWidth="2"
              />
            </svg>
          </m.div>
        </div>
      </div>

      <m.p
        className="mt-8 font-serif text-[44px] leading-none text-burgundy"
        initial={animated ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.3, duration: 0.6, ease: calm }}
      >
        Poise and Dew
      </m.p>
      <m.p
        className="mt-3 text-[12px] font-semibold uppercase tracking-[0.2em] text-plum/80"
        initial={animated ? { opacity: 0, y: 6 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.6, duration: 0.5, ease: calm }}
      >
        Your beauty, on schedule
      </m.p>

      {/* Three small progress dots */}
      <div
        className="absolute flex gap-1.5"
        style={{ bottom: 'calc(env(safe-area-inset-bottom) + 3rem)' }}
        aria-hidden="true"
      >
        {dots.map((settle, i) => (
          <m.span
            key={i}
            className="block h-1.5 w-1.5 bg-burgundy"
            initial={animated ? { opacity: 0 } : false}
            animate={mode === 'hold' ? { opacity: [0.25, 1, 0.25] } : { opacity: settle }}
            transition={
              mode === 'hold'
                ? { duration: 1.2, repeat: Infinity, delay: i * 0.2, ease: 'easeInOut' }
                : { delay: 2.0 + i * 0.15, duration: 0.3 }
            }
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Cold-start loading screen. Plays the intro (about 2.6 s), holds on the idle loop if the app is
 * not ready yet, then fades out and calls onDone. Reduced motion: the static final frame fades in,
 * stays briefly, and fades out when ready.
 */
export function LoadingScreen({
  ready,
  onReveal,
  onDone,
}: {
  ready: boolean;
  /** Called when the fade out starts, so the app can mount underneath and animate in. */
  onReveal?: () => void;
  onDone: () => void;
}) {
  const reduced = useReducedMotionSafe();
  const phase = useSplashPhase({ ready, reduced });

  useEffect(() => {
    if (phase === 'exit') onReveal?.();
    if (phase === 'done') onDone();
  }, [phase, onReveal, onDone]);

  const leaving = phase === 'exit' || phase === 'done';
  return (
    <m.div
      role="status"
      aria-live="polite"
      aria-label="Loading Poise and Dew"
      aria-busy={!leaving}
      className="fixed inset-0 z-[60]"
      initial={reduced ? { opacity: 0 } : false}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: (leaving ? EXIT_MS : 250) / 1000, ease: 'easeOut' }}
      style={{ pointerEvents: leaving ? 'none' : 'auto' }}
    >
      <SplashArt mode={reduced ? 'static' : phase === 'hold' ? 'hold' : 'intro'} />
    </m.div>
  );
}
