import type { ReactNode } from 'react';
import { CamelliaMark } from './CamelliaMark';
import { cn } from './cn';

export interface EmptyStateProps {
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}

/** Calm empty state with the camellia line illustration. */
export function EmptyState({ title, body, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-8 text-center', className)}>
      <div className="relative mb-4 h-24 w-24 text-burgundy/70">
        <div aria-hidden="true" className="absolute inset-2 rounded-full bg-pale-rose" />
        <CamelliaMark className="relative h-full w-full" />
      </div>
      <p className="font-serif text-[24px] leading-tight text-burgundy">{title}</p>
      {body && <p className="mt-1.5 max-w-[30ch] text-[14px] leading-relaxed text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
