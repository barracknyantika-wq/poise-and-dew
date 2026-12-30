import { InlineAlert, cn, useReducedMotionSafe } from '@poise/ui';
import { ArrowRight } from 'lucide-react';
import { m } from 'motion/react';
import { useRef, useState } from 'react';
import welcomePhoto from '../../assets/photos/welcome.webp';
import { useAuth } from '../AuthProvider';
import { WELCOME_SLIDES } from '../scene';

/**
 * First screen when signed out: a full-bleed portrait, three swipeable intro slides with page
 * dots, then Get started (sign up) and Sign in. A bottom scrim keeps the white text above 4.5:1.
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
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  const onScroll = () => {
    const el = track.current;
    if (!el || el.clientWidth === 0) return;
    const next = Math.min(
      WELCOME_SLIDES.length - 1,
      Math.max(0, Math.round(el.scrollLeft / el.clientWidth)),
    );
    if (next !== index) setIndex(next);
  };

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-[#3B2A24] text-white"
      data-testid="welcome-photo"
    >
      <m.img
        src={welcomePhoto}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover object-[50%_20%]"
        initial={reduced ? false : { scale: 1.06 }}
        animate={{ scale: 1 }}
        transition={{ duration: 6, ease: [0.22, 1, 0.36, 1] }}
      />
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
          ref={track}
          onScroll={onScroll}
          role="region"
          tabIndex={0}
          aria-roledescription="carousel"
          aria-label="About Poise and Dew"
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white/70 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {WELCOME_SLIDES.map((slide, i) => (
            <section
              key={slide.title}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${WELCOME_SLIDES.length}`}
              aria-hidden={i !== index}
              className="w-full shrink-0 snap-start px-7"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/85">
                {slide.eyebrow}
              </p>
              {i === 0 ? (
                <h1 className="type-headline mt-2.5 max-w-[17ch] text-[38px] leading-[1.04] text-white">
                  {slide.title}
                </h1>
              ) : (
                <h2 className="type-headline mt-2.5 max-w-[17ch] text-[38px] leading-[1.04] text-white">
                  {slide.title}
                </h2>
              )}
              <p className="mt-3 max-w-[290px] text-[14.5px] leading-normal text-white/90">
                {slide.body}
              </p>
            </section>
          ))}
        </div>

        <div className="px-7">
          {/* Page dots follow the swipe (indicators; the slides carry "1 of 3" for screen readers). */}
          <div aria-hidden="true" className="mt-4 mb-3 flex gap-1.5" data-testid="welcome-dots">
            {WELCOME_SLIDES.map((slide, i) => (
              <span
                key={slide.title}
                data-active={i === index ? 'true' : undefined}
                className={cn(
                  'block h-1.5 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none',
                  i === index ? 'w-[18px] bg-white' : 'w-1.5 bg-white/45',
                )}
              />
            ))}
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
            <button type="button" onClick={onOpenPrivacy} className="min-h-11 cursor-pointer px-1">
              Privacy
            </button>
            <button type="button" onClick={onOpenTerms} className="min-h-11 cursor-pointer px-1">
              Terms
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
}
