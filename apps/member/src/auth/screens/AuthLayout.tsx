import { PageTransition } from '@poise/ui';
import type { ReactNode } from 'react';

/** Plain blush page for consent, legal text and set-up notices (no photo hero). */
export function AuthLayout({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
  onOpenPrivacy,
  onOpenTerms,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
}) {
  return (
    <PageTransition>
      <main
        className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-6"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top) + 3.5rem)',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 2rem)',
        }}
      >
        <p className="type-subhead relative text-burgundy">Poise and Dew</p>
        {eyebrow && <p className="type-eyebrow relative mt-8 text-muted">{eyebrow}</p>}
        <h1 className={`type-title relative text-plum ${eyebrow ? 'mt-1' : 'mt-8'}`}>{title}</h1>
        {subtitle && <div className="type-body relative mt-2 text-muted">{subtitle}</div>}
        <div className="relative mt-7 flex-1">{children}</div>
        {footer && <div className="relative mt-6">{footer}</div>}
        {(onOpenPrivacy || onOpenTerms) && (
          <nav
            aria-label="Legal"
            className="type-meta relative mt-6 flex justify-center gap-5 text-muted"
          >
            {onOpenPrivacy && (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="min-h-11 cursor-pointer underline-offset-4 hover:underline"
              >
                Privacy
              </button>
            )}
            {onOpenTerms && (
              <button
                type="button"
                onClick={onOpenTerms}
                className="min-h-11 cursor-pointer underline-offset-4 hover:underline"
              >
                Terms
              </button>
            )}
          </nav>
        )}
      </main>
    </PageTransition>
  );
}
