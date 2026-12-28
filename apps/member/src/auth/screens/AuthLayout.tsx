import { CamelliaMark, PageTransition } from '@poise/ui';
import type { ReactNode } from 'react';

/** Shared frame for the signed-out screens: blush, camellia, serif title, legal links. */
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
        <CamelliaMark
          className="pointer-events-none absolute -top-16 -right-20 h-64 w-64 text-burgundy/[0.07]"
          strokeWidth={1.1}
        />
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

/** A text button for secondary actions ("Forgot password?"). */
export function LinkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="type-label min-h-11 cursor-pointer text-[15px] text-burgundy underline decoration-gold/60 underline-offset-4"
    >
      {children}
    </button>
  );
}
