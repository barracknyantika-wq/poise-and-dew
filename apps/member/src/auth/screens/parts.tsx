import { cn } from '@poise/ui';
import { ArrowRight, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSheetKeyboardOpen } from '../sheetKeyboard';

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

/**
 * One 12 px line at the foot of the sheet. Terms and Privacy open the legal pages.
 */
export function LegalLine({
  onOpenPrivacy,
  onOpenTerms,
}: {
  onOpenPrivacy?: () => void;
  onOpenTerms?: () => void;
}) {
  if (!onOpenPrivacy || !onOpenTerms) return null;
  // Inline boxes 44 px tall with -14 px margins: a full touch target, still a 16 px line.
  const link =
    'inline-flex min-h-11 min-w-11 -my-3.5 cursor-pointer items-center justify-center px-0.5 align-middle font-semibold text-plum underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-burgundy';
  return (
    <p className="text-center text-[12px] leading-4 text-muted" data-testid="legal-line">
      By continuing you agree to our{' '}
      <button type="button" onClick={onOpenTerms} className={link}>
        Terms
      </button>{' '}
      and{' '}
      <button type="button" onClick={onOpenPrivacy} className={link}>
        Privacy
      </button>
    </p>
  );
}

/**
 * "By creating an account you agree to our Terms of Use and Privacy Policy." under the main
 * button (task 1.11). Both links open the legal text in a sheet; 48 px tall touch targets.
 */
export function TermsLine({
  onOpenTerms,
  onOpenPrivacy,
}: {
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
}) {
  const link =
    'inline-flex min-h-12 -my-4 cursor-pointer items-center px-0.5 align-middle font-semibold text-plum underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-burgundy';
  return (
    <p className="text-center text-[12.5px] leading-5 text-muted" data-testid="terms-line">
      By creating an account you agree to our{' '}
      <button type="button" onClick={onOpenTerms} className={link}>
        Terms of Use
      </button>{' '}
      and{' '}
      <button type="button" onClick={onOpenPrivacy} className={link}>
        Privacy Policy
      </button>
      .
    </p>
  );
}

/**
 * The sheet's main action: a full width burgundy pill with a round arrow on the right, like Get
 * started on Welcome. While busy a spinner takes the arrow's place and the label stays put.
 */
export function PrimaryPill({ children, busy }: { children: ReactNode; busy: boolean }) {
  return (
    <button
      type="submit"
      disabled={busy}
      aria-busy={busy || undefined}
      className="flex h-14 w-full cursor-pointer items-center justify-between rounded-full bg-burgundy ps-6 pe-1.5 text-[16px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(124,58,78,0.7)] focus:outline-none focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_28%,transparent)] active:scale-[0.99] disabled:cursor-default"
    >
      {children}
      <span
        aria-hidden="true"
        className="flex h-11 w-11 items-center justify-center rounded-full bg-white/18"
        data-testid={busy ? 'pill-spinner' : 'pill-arrow'}
      >
        {busy ? (
          <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" strokeWidth={2.2} />
        ) : (
          <ArrowRight className="h-5 w-5" strokeWidth={2.2} />
        )}
      </span>
    </button>
  );
}

const STRENGTH_TONE = ['bg-plum/15', 'bg-[#C27C6B]', 'bg-gold', 'bg-sage', 'bg-sage'] as const;

/** Four short segments under the password: a gentle guide, not a rule (the rule is 8 characters). */
export function StrengthBar({ score }: { score: 0 | 1 | 2 | 3 | 4 }) {
  return (
    <div
      aria-hidden="true"
      className="mt-2 grid grid-cols-4 gap-1.5 px-1"
      data-testid="strength-bar"
      data-score={score}
    >
      {[1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={cn(
            'h-1 rounded-full transition-colors duration-300 motion-reduce:transition-none',
            i <= score ? STRENGTH_TONE[score] : 'bg-plum/12',
          )}
        />
      ))}
    </div>
  );
}

/**
 * Holds the main action. While the keyboard is open it is pinned to the bottom of the sheet,
 * right above the keyboard, on the sheet's background with a soft top shadow; the form scrolls
 * behind it.
 */
export function PinnedAction({ children }: { children: ReactNode }) {
  const keyboardOpen = useSheetKeyboardOpen();
  return (
    <div
      data-testid="pinned-action"
      data-pinned={keyboardOpen ? 'true' : undefined}
      className={cn(
        'sticky bottom-0 z-10 -mx-6 px-6',
        keyboardOpen &&
          'bg-blush py-3 shadow-[0_-10px_18px_-12px_rgba(59,34,48,0.35)] supports-[backdrop-filter]:bg-[rgba(251,241,238,0.97)]',
      )}
    >
      {children}
    </div>
  );
}
