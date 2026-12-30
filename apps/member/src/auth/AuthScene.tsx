import { ChevronLeft } from 'lucide-react';
import { PageTransition, useReducedMotionSafe } from '@poise/ui';
import { m, type Variants } from 'motion/react';
import { Children, useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import welcomePhoto from '../assets/photos/welcome.webp';
import { LegalLine } from './screens/parts';
import { SheetKeyboardContext, useSheetKeyboardOpen } from './sheetKeyboard';
import { useKeyboardInset } from './useKeyboardInset';

/**
 * The signed-out frame after Welcome, as its continuation: the same portrait full bleed under a
 * plum gradient, a small wordmark (and a back chevron) at the top, and a frosted blush sheet
 * rising from the bottom. The sheet takes the height its content needs and the photo keeps the
 * rest; when the keyboard opens the photo gives way first, then the sheet body scrolls.
 */
export function AuthScene({ children, onBack }: { children: ReactNode; onBack?: () => void }) {
  const reduced = useReducedMotionSafe();
  const { open, inset } = useKeyboardInset();
  const body = useRef<HTMLDivElement>(null);

  // When the keyboard opens, bring the focused field into view (inputs carry scroll margins
  // that keep 16 px clear of the top and of the pinned button).
  useEffect(() => {
    if (!open) return;
    const id = window.setTimeout(() => {
      const el = document.activeElement;
      if (el instanceof HTMLElement && body.current?.contains(el)) {
        el.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
      }
    }, 280);
    return () => window.clearTimeout(id);
  }, [open, reduced]);

  return (
    <SheetKeyboardContext.Provider value={open}>
      <div
        className="fixed inset-x-0 top-0 overflow-hidden bg-[#3B2A24]"
        style={{ bottom: inset }}
        data-testid="auth-scene"
        data-keyboard={open ? 'open' : 'closed'}
      >
        <img
          src={welcomePhoto}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover object-[50%_20%]"
        />
        {/* Plum gradient: a light veil over the top 35 percent, deep at the foot. */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(59,34,48,.34) 0%, rgba(59,34,48,.16) 35%, rgba(59,34,48,.62) 62%, rgba(42,22,34,.9) 100%)',
          }}
        />

        <div className="relative flex h-full flex-col">
          <div
            className="flex shrink-0 items-center gap-0.5 px-3"
            style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.5rem)' }}
          >
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-white focus:outline-none focus-visible:bg-white/15"
              >
                <ChevronLeft className="h-6 w-6" strokeWidth={1.9} aria-hidden="true" />
              </button>
            )}
            <p
              className={`type-headline flex min-h-11 items-center text-[19px] tracking-[0.01em] text-white ${onBack ? '' : 'ps-3'}`}
            >
              Poise and Dew
            </p>
          </div>

          {/* The photo area: whatever height the sheet does not need. */}
          <div aria-hidden="true" className={open ? 'flex-1' : 'min-h-4 flex-1'} />

          <m.section
            aria-label="Account"
            className="relative mx-auto flex min-h-0 w-full max-w-md shrink flex-col rounded-t-[28px] bg-blush shadow-[0_-14px_36px_-16px_rgba(30,14,22,0.45)] supports-[backdrop-filter]:bg-[rgba(251,241,238,0.92)] supports-[backdrop-filter]:backdrop-blur-xl"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 48 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reduced
                ? { duration: 0.3 }
                : { type: 'spring', stiffness: 260, damping: 28, mass: 0.9 }
            }
          >
            <span
              aria-hidden="true"
              className="mx-auto mt-2.5 mb-1 block h-1 w-9 shrink-0 rounded-full bg-plum/20"
            />
            <div
              ref={body}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-3"
              style={{
                paddingBottom: open ? '0.75rem' : 'calc(env(safe-area-inset-bottom) + 1rem)',
              }}
            >
              {children}
            </div>
          </m.section>
        </div>
      </div>
    </SheetKeyboardContext.Provider>
  );
}

/**
 * One screen's content inside the sheet, 16 px apart: title, subtitle, the form, a footer link
 * and the one-line legal note. While the keyboard is open the subtitle and legal note step aside
 * so the heading, fields and button fit above it.
 */
export function SheetPage({
  title,
  subtitle,
  children,
  footer,
  onOpenPrivacy,
  onOpenTerms,
}: {
  title?: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
}) {
  const keyboardOpen = useSheetKeyboardOpen();
  return (
    <PageTransition className="flex flex-col gap-4">
      {(title || subtitle) && (
        <div>
          {title && <h2 className="type-headline text-[30px] leading-[1.1] text-plum">{title}</h2>}
          {subtitle && !keyboardOpen && <div className="type-body mt-1 text-muted">{subtitle}</div>}
        </div>
      )}
      {children}
      {footer}
      {!keyboardOpen && <LegalLine onOpenPrivacy={onOpenPrivacy} onOpenTerms={onOpenTerms} />}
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
