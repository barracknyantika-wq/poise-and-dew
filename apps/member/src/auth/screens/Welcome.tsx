import { InlineAlert, cn, useReducedMotionSafe } from '@poise/ui';
import { ArrowRight } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import welcomePhoto from '../../assets/photos/welcome.webp';
import { useAuth } from '../AuthProvider';
import { WELCOME_SLIDES } from '../scene';
import { useWelcomeAutoplay } from '../useWelcomeAutoplay';

/** A horizontal drag longer than this (px) is a swipe. */
const SWIPE_PX = 48;
const COUNT = WELCOME_SLIDES.length;

/**
 * First screen when signed out: a full-bleed portrait and three intro slides that play by
 * themselves (5 s each, looping), then Get started (sign up) and Sign in. Swiping changes the
 * slide and restarts the clock; pressing and holding the photo pauses it. With reduced motion
 * there is no autoplay, zoom or slide, only a crossfade on swipe, and the bar becomes dots.
 * A bottom scrim keeps the white text above 4.5:1.
 */
export function Welcome({
  onCreateAccount,
  onSignIn,
  onOpenPrivacy,
  onOpenTerms,
}: {
  onCreateAccount: () => void;
  onSignIn: () => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}) {
  const { notice } = useAuth();
  const reduced = useReducedMotionSafe();
  const { state, dispatch, running } = useWelcomeAutoplay(COUNT, reduced);
  const { index, cycle } = state;
  const slide = WELCOME_SLIDES[index];
  const start = useRef<{ x: number; y: number } | null>(null);

  const step = (delta: 1 | -1) => dispatch({ type: 'step', delta });

  const onPointerDown = (e: PointerEvent) => {
    if ((e.target as Element).closest('button, a, [role="alert"]')) return;
    start.current = { x: e.clientX, y: e.clientY };
    dispatch({ type: 'hold', reason: 'press' });
  };
  const onPointerEnd = (e: PointerEvent) => {
    const from = start.current;
    start.current = null;
    if (!from) return;
    dispatch({ type: 'release', reason: 'press' });
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (e.type === 'pointerup' && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      step(dx < 0 ? 1 : -1);
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else return;
    e.preventDefault();
  };

  const playState = { animationPlayState: running ? 'running' : 'paused' } as const;
  const Title = index === 0 ? 'h1' : 'h2';

  return (
    <div
      className="fixed inset-0 touch-pan-y overflow-hidden bg-[#3B2A24] text-white select-none"
      data-testid="welcome-photo"
      data-running={running ? 'true' : undefined}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onPointerLeave={onPointerEnd}
    >
      <AnimatePresence initial={false}>
        <m.div
          key={index}
          aria-hidden="true"
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeInOut' }}
        >
          <img
            key={cycle}
            src={welcomePhoto}
            alt=""
            draggable={false}
            className={cn('h-full w-full object-cover', !reduced && 'welcome-zoom')}
            style={{ objectPosition: slide.focus, ...(reduced ? null : playState) }}
          />
        </m.div>
      </AnimatePresence>
      {/* Scrim: light at the top for the wordmark, deep at the foot for the text (4.5:1). */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(40,24,20,.32) 0%, rgba(40,24,20,0) 24%, rgba(40,24,20,.12) 40%, rgba(32,19,17,.72) 62%, rgba(30,18,16,.92) 100%)',
        }}
      />

      <p
        className="type-headline absolute start-7 text-[26px] tracking-[0.01em] text-white"
        style={{ top: 'calc(env(safe-area-inset-top) + 3rem)' }}
      >
        Poise and Dew
      </p>

      <div
        className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-md"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.25rem)' }}
      >
        {notice && (
          <div className="px-7 pb-3">
            <InlineAlert tone="success">{notice}</InlineAlert>
          </div>
        )}

        <div
          role="region"
          tabIndex={0}
          aria-roledescription="carousel"
          aria-label="About Poise and Dew"
          onKeyDown={onKeyDown}
          onFocus={() => dispatch({ type: 'hold', reason: 'focus' })}
          onBlur={() => dispatch({ type: 'release', reason: 'focus' })}
          className="grid min-h-[168px] px-7 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white/70"
        >
          <AnimatePresence initial={false} mode="popLayout">
            <m.section
              key={index}
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${COUNT}`}
              aria-live={running ? 'off' : 'polite'}
              className="col-start-1 row-start-1 self-end"
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.6 : 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/85">
                {slide.eyebrow}
              </p>
              <Title className="type-headline mt-2.5 max-w-[17ch] text-[38px] leading-[1.04] text-white">
                {slide.title}
              </Title>
              <p className="mt-3 max-w-[290px] text-[14.5px] leading-normal text-white/90">
                {slide.body}
              </p>
            </m.section>
          </AnimatePresence>
        </div>

        <div className="px-7">
          {/* Progress: indicators only (the slide carries "1 of 3" for screen readers). */}
          <div
            aria-hidden="true"
            className={cn('mt-4 mb-3 flex', reduced ? 'gap-1.5' : 'gap-1')}
            data-testid="welcome-dots"
            data-mode={reduced ? 'dots' : 'bar'}
          >
            {WELCOME_SLIDES.map((s, i) =>
              reduced ? (
                <span
                  key={s.title}
                  data-active={i === index ? 'true' : undefined}
                  className={cn(
                    'block h-1.5 rounded-full',
                    i === index ? 'w-[18px] bg-white' : 'w-1.5 bg-white/45',
                  )}
                />
              ) : (
                <span
                  key={s.title}
                  data-active={i === index ? 'true' : undefined}
                  data-state={i < index ? 'done' : i === index ? 'active' : 'upcoming'}
                  className="relative block h-[3px] w-7 overflow-hidden rounded-full bg-white/35"
                >
                  {i < index && <span className="absolute inset-0 bg-white" />}
                  {i === index && (
                    <span
                      key={cycle}
                      className="welcome-fill absolute inset-0 bg-white"
                      style={playState}
                    />
                  )}
                </span>
              ),
            )}
          </div>

          <button
            type="button"
            onClick={onCreateAccount}
            className="mt-1 flex h-[60px] w-full cursor-pointer items-center justify-between rounded-full bg-white ps-[26px] pe-2 text-[16px] font-semibold text-plum shadow-[0_10px_30px_rgba(20,10,8,0.25)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-[0.99]"
          >
            Get started
            <span
              aria-hidden="true"
              className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-plum text-white"
            >
              <ArrowRight className="h-5 w-5" strokeWidth={2.2} />
            </span>
          </button>

          <p className="mt-2 flex items-center justify-center gap-1 text-[14px] text-white/90">
            I already have an account
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-11 cursor-pointer px-1 font-semibold text-white underline underline-offset-[3px]"
            >
              Sign in
            </button>
          </p>

          <nav aria-label="Legal" className="flex justify-center gap-5 text-[12px] text-white/75">
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="min-h-11 min-w-11 cursor-pointer px-1"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={onOpenTerms}
              className="min-h-11 min-w-11 cursor-pointer px-1"
            >
              Terms
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
}
