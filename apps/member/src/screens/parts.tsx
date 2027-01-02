import { ChevronLeft, ChevronRight } from 'lucide-react';
import { NAV_CLEARANCE, cn } from '@poise/ui';
import type { ReactNode } from 'react';
import type { CalendarKind } from '../sample/data';

/** Small uppercase label above titles ("NEXT VISIT", "COMING UP"). */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('type-eyebrow text-muted', className)}>{children}</p>;
}

export function ScreenTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h1 className={cn('type-title text-burgundy', className)}>{children}</h1>;
}

/**
 * Page padding that clears the bottom navigation and the safe areas. Tabs pass `withHeader`:
 * their PageHeader starts at the safe area itself, so the page adds no top padding.
 */
export function Screen({
  children,
  className,
  withHeader = false,
}: {
  children: ReactNode;
  className?: string;
  withHeader?: boolean;
}) {
  return (
    <div
      className={cn('mx-auto w-full max-w-md px-6', className)}
      style={{
        paddingTop: withHeader ? undefined : 'calc(env(safe-area-inset-top) + 3.25rem)',
        paddingBottom: NAV_CLEARANCE,
      }}
    >
      {children}
    </div>
  );
}

export const KIND_DOT: Record<CalendarKind, string> = {
  visit: 'bg-burgundy',
  routine: 'bg-sage',
  me: 'bg-gold',
};

export const KIND_BORDER: Record<CalendarKind, string> = {
  visit: 'border-s-burgundy',
  routine: 'border-s-sage',
  me: 'border-s-gold',
};

export function Chevron({ className }: { className?: string }) {
  return <ChevronRight aria-hidden="true" className={cn('h-5 w-5', className)} strokeWidth={2} />;
}

export function TextField({
  label,
  placeholder,
  type = 'text',
  value,
  onChange,
  maxLength,
}: {
  label: string;
  placeholder?: string;
  type?: string;
  /** Controlled value; leave out for a free field. */
  value?: string;
  onChange?: (next: string) => void;
  maxLength?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-muted">{label}</span>
      <input
        type={type}
        placeholder={placeholder}
        maxLength={maxLength}
        {...(value !== undefined ? { value } : {})}
        {...(onChange ? { onChange: (e) => onChange(e.target.value) } : {})}
        className="min-h-12 w-full rounded-[var(--radius-field)] border border-line bg-surface px-4 text-[15px] text-plum placeholder:text-muted/60"
      />
    </label>
  );
}

/** Back link at the top of a pushed screen ("‹ Me"). */
export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Back to ${label}`}
      className="-ms-3 -mt-4 flex min-h-12 cursor-pointer items-center gap-1 px-3 text-[15px] font-semibold text-burgundy"
    >
      <ChevronLeft aria-hidden="true" className="h-5 w-5" strokeWidth={2} />
      {label}
    </button>
  );
}
