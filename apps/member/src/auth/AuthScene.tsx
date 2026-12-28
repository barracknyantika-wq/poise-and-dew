import { PageTransition, useReducedMotionSafe } from '@poise/ui';
import { m, type Variants } from 'motion/react';
import { Children, useEffect, type FormEvent, type ReactNode } from 'react';
import { AuthHero } from './AuthHero';
import { HERO_TRANSITION } from './scene';
import { LegalLinks } from './screens/parts';
import { useKeyboardOpen } from './useKeyboardOpen';

/** Spacer under the fixed hero: the sheet overlaps the photo by 2rem; the compact strip sits on top as a header. */
const SPACER = {
  open: 'h-[calc(55dvh-2rem)]',
  compact: 'h-[calc(env(safe-area-inset-top)+5rem)]',
} as const;

/**
 * The signed-out frame: the photo hero at the top and a rounded sheet that
 * rises over it. While the keyboard is open the hero shrinks to a slim strip
 * and the focused field is scrolled into the middle of what is left.
 */
export function AuthScene({ headline, children }: { headline: string; children: ReactNode }) {
  const reduced = useReducedMotionSafe();
  const keyboardOpen = useKeyboardOpen();

  useEffect(() => {
    if (!keyboardOpen) return;
    const id = window.setTimeout(() => {
      const el = document.activeElement;
      if (el instanceof HTMLElement && el !== document.body) {
        el.scrollIntoView?.({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
      }
    }, 320);
    return () => window.clearTimeout(id);
  }, [keyboardOpen, reduced]);

  return (
    <div className="relative mx-auto flex min-h-dvh w-full flex-col bg-blush">
      <AuthHero headline={headline} compact={keyboardOpen} />
      <div
        aria-hidden="true"
        className={`shrink-0 ${HERO_TRANSITION} ${keyboardOpen ? SPACER.compact : SPACER.open}`}
      />
      <m.section
        aria-label="Account"
        className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col rounded-t-[28px] bg-blush px-6 pt-7 shadow-[0_-14px_36px_-16px_rgba(59,34,48,0.35)]"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.5rem)' }}
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 48 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          reduced ? { duration: 0.3 } : { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 }
        }
      >
        {children}
      </m.section>
    </div>
  );
}

/** One screen's content inside the sheet: title, body, footer link and the legal links. */
export function SheetPage({
  title,
  subtitle,
  children,
  footer,
  onOpenPrivacy,
  onOpenTerms,
  onBack,
}: {
  onBack?: () => void;
  title?: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
}) {
  return (
    <PageTransition className="flex flex-1 flex-col">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="type-label -ms-2 -mt-3 mb-1 inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-1 self-start rounded-full px-2 text-[15px] text-muted focus:outline-none focus-visible:text-burgundy focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_18%,transparent)]"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
            <path
              d="M14.5 6 8.5 12l6 6"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Back
        </button>
      )}
      {title && <h2 className="type-headline text-plum">{title}</h2>}
      {subtitle && <div className="type-body mt-1.5 text-muted">{subtitle}</div>}
      <div className={title || subtitle ? 'mt-6' : undefined}>{children}</div>
      <div className="mt-auto pt-6">
        {footer}
        <LegalLinks onOpenPrivacy={onOpenPrivacy} onOpenTerms={onOpenTerms} />
      </div>
    </PageTransition>
  );
}

const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.12 } },
};
const staggerChild: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.38, ease: [0.22, 1, 0.36, 1] } },
};
const staggerChildReduced: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2 } },
};

/** A form whose direct children fade up one after another (fade only with reduced motion). */
export function StaggerForm({
  onSubmit,
  children,
  className = 'space-y-4',
}: {
  onSubmit?: (e: FormEvent) => void;
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  const variants = reduced ? staggerChildReduced : staggerChild;
  const items = Children.toArray(children).map((child, i) => (
    <m.div key={(child as { key?: string | null }).key ?? i} variants={variants}>
      {child}
    </m.div>
  ));
  return onSubmit ? (
    <m.form
      onSubmit={onSubmit}
      noValidate
      className={className}
      variants={staggerParent}
      initial="hidden"
      animate="show"
    >
      {items}
    </m.form>
  ) : (
    <m.div className={className} variants={staggerParent} initial="hidden" animate="show">
      {items}
    </m.div>
  );
}
