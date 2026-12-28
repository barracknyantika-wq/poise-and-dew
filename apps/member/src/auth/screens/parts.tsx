import type { ReactNode } from 'react';

/** A text button for secondary actions ("Forgot password?"). 44 px tall. */
export function LinkButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="type-label inline-flex min-h-11 cursor-pointer items-center text-[15px] text-burgundy underline decoration-gold/60 underline-offset-4"
    >
      {children}
    </button>
  );
}

/** Privacy and Terms, at the foot of every signed-out screen. */
export function LegalLinks({
  onOpenPrivacy,
  onOpenTerms,
}: {
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
}) {
  if (!onOpenPrivacy && !onOpenTerms) return null;
  const linkClass =
    'min-h-11 min-w-11 cursor-pointer px-1 underline-offset-4 hover:underline focus-visible:underline';
  return (
    <nav aria-label="Legal" className="type-meta mt-4 flex justify-center gap-5 text-muted">
      {onOpenPrivacy && (
        <button type="button" onClick={onOpenPrivacy} className={linkClass}>
          Privacy
        </button>
      )}
      {onOpenTerms && (
        <button type="button" onClick={onOpenTerms} className={linkClass}>
          Terms
        </button>
      )}
    </nav>
  );
}

/** "or" between the email form and Google. */
export function Divider() {
  return (
    <div className="flex items-center gap-3" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      <span className="type-eyebrow text-muted">or</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
