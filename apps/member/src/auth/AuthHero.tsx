import { useReducedMotionSafe } from '@poise/ui';
import { AnimatePresence, m } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { WELCOME_PHOTO } from '../assets/photos/welcomePhoto';
import { HERO_HEIGHT, HERO_TRANSITION } from './scene';

/** Dew sparkles over the petals: position in % of the hero, size in px, twinkle delay in s. */
const SPARKLES = [
  { x: 36, y: 46, size: 11, delay: 0 },
  { x: 63, y: 40, size: 9, delay: 1.3 },
  { x: 50, y: 61, size: 12, delay: 2.4 },
  { x: 72, y: 58, size: 8, delay: 0.7 },
  { x: 41, y: 72, size: 10, delay: 3.1 },
] as const;

const sparkleStyle = (size: number) => ({
  width: size,
  height: size,
  marginLeft: -size / 2,
  marginTop: -size / 2,
  background:
    'radial-gradient(circle, rgba(255,255,255,0.95) 0 22%, rgba(255,255,255,0.45) 38%, rgba(255,255,255,0) 70%)',
});

export interface AuthHeroProps {
  headline: string;
  /** Slim strip while the keyboard is open: wordmark only. */
  compact?: boolean;
  /** Optional muted loop over the photo (not shipped yet, see CREDITS.md). */
  video?: string;
}

/**
 * Full-bleed photo for the signed-out screens. It fades from blurred to sharp
 * once loaded, drifts very slowly (transform only), carries a few dew
 * sparkles, and fades into blush where the sheet begins.
 */
export function AuthHero({ headline, compact = false, video }: AuthHeroProps) {
  const reduced = useReducedMotionSafe();
  const [loaded, setLoaded] = useState(false);

  return (
    <div
      data-testid="auth-hero"
      data-compact={compact || undefined}
      className={`fixed inset-x-0 top-0 overflow-hidden bg-plum ${HERO_TRANSITION} ${
        compact ? 'z-20' : 'z-0'
      } ${compact ? HERO_HEIGHT.compact : HERO_HEIGHT.open}`}
    >
      <m.div
        aria-hidden="true"
        data-drift={reduced ? undefined : true}
        className="absolute inset-0 origin-[50%_40%]"
        animate={reduced ? undefined : { scale: [1, 1.06] }}
        transition={
          reduced
            ? undefined
            : { duration: 20, ease: 'easeInOut', repeat: Infinity, repeatType: 'mirror' }
        }
      >
        <img
          src={WELCOME_PHOTO.placeholder}
          alt=""
          className="absolute inset-0 h-full w-full scale-110 object-cover object-[50%_30%] blur-xl"
        />
        <m.img
          src={WELCOME_PHOTO.src}
          alt=""
          width={WELCOME_PHOTO.width}
          height={WELCOME_PHOTO.height}
          decoding="async"
          fetchPriority="high"
          onLoad={() => setLoaded(true)}
          className="absolute inset-0 h-full w-full object-cover object-[50%_30%]"
          initial={reduced ? { opacity: 0 } : { opacity: 0, filter: 'blur(12px)' }}
          animate={
            loaded
              ? reduced
                ? { opacity: 1 }
                : { opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }
              : undefined
          }
          transition={{ duration: reduced ? 0.3 : 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
        {video && <HeroVideo src={video} poster={WELCOME_PHOTO.src} />}
        {SPARKLES.map((s, i) => (
          <m.span
            key={i}
            data-testid="dew-sparkle"
            className="absolute block rounded-full"
            style={{ left: `${s.x}%`, top: `${s.y}%`, ...sparkleStyle(s.size) }}
            initial={{ opacity: 0 }}
            animate={reduced ? { opacity: 0.8 } : { opacity: [0.2, 0.95, 0.2] }}
            transition={
              reduced
                ? { duration: 0.3 }
                : { duration: 4.2, delay: s.delay, repeat: Infinity, ease: 'easeInOut' }
            }
          />
        ))}
      </m.div>

      {/* Soft dark scrim only where the words sit, then the fade into blush. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[78%]"
        style={{
          background:
            'radial-gradient(140% 80% at 15% 0%, rgba(59,34,48,0.74) 0%, rgba(59,34,48,0.55) 42%, rgba(59,34,48,0) 80%)',
        }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[28%] bg-linear-to-b from-blush/0 via-blush/45 to-blush"
      />

      <div
        className="relative px-6"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 1.25rem)' }}
      >
        <p className="type-subhead text-white [text-shadow:0_1px_12px_rgba(59,34,48,0.45)]">
          Poise and Dew
        </p>
        <AnimatePresence mode="wait" initial={false}>
          {!compact && (
            <m.h1
              key={headline}
              className="type-title mt-3 max-w-[18ch] text-white [text-shadow:0_2px_18px_rgba(59,34,48,0.5)]"
              initial={{ opacity: 0, y: reduced ? 0 : 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              {headline}
            </m.h1>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Muted loop with the photo as poster. Skipped on data saver, paused when hidden. */
function HeroVideo({ src, poster }: { src: string; poster: string }) {
  const reduced = useReducedMotionSafe();
  const ref = useRef<HTMLVideoElement>(null);
  const saveData =
    (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ===
    true;
  const skip = reduced || saveData;

  useEffect(() => {
    if (skip) return;
    const onVisibility = () => {
      const el = ref.current;
      if (!el) return;
      if (document.hidden) el.pause();
      else void el.play().catch(() => {});
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [skip]);

  if (skip) return null;
  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      muted
      loop
      autoPlay
      playsInline
      preload="metadata"
      className="absolute inset-0 h-full w-full object-cover object-[50%_30%]"
    />
  );
}
