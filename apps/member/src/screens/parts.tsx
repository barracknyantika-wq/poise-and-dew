import { cn } from '@poise/ui';
import type { ReactNode } from 'react';
import type { CalendarKind } from '../sample/data';

/** Small uppercase label above titles ("NEXT VISIT", "COMING UP"). */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn('text-[12px] font-semibold uppercase tracking-[0.16em] text-muted', className)}
    >
      {children}
    </p>
  );
}

export function ScreenTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h1 className={cn('text-[38px] leading-[1.05] text-burgundy', className)}>{children}</h1>;
}

/** Page padding that clears the bottom navigation and the safe areas. */
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn('mx-auto w-full max-w-md px-6', className)}
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 3.25rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 7.5rem)',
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
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('h-5 w-5', className)} fill="none">
      <path
        d="M9 6l6 6-6 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TextField({
  label,
  placeholder,
  type = 'text',
}: {
  label: string;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-muted">{label}</span>
      <input
        type={type}
        placeholder={placeholder}
        className="min-h-12 w-full rounded-[var(--radius-field)] border border-line bg-surface px-4 text-[15px] text-plum placeholder:text-muted/60"
      />
    </label>
  );
}
