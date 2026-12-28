import type { ReactNode } from 'react';
import { cn } from './cn';
import { DewdropMark } from './DewdropMark';

export interface EmptyStateProps {
  title: string;
  body?: string;
  action?: ReactNode;
  className?: string;
}

/** Calm empty state with the brand dewdrop on a pale rose disc. */
export function EmptyState({ title, body, action, className }: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center px-6 py-8 text-center', className)}>
      <div className="relative mb-4 flex h-24 w-24 items-center justify-center">
        <div aria-hidden="true" className="absolute inset-1 rounded-full bg-pale-rose" />
        <DewdropMark className="relative h-12 w-10" />
      </div>
      <p className="font-serif text-[24px] leading-tight text-burgundy">{title}</p>
      {body && <p className="mt-1.5 max-w-[30ch] text-[14px] leading-relaxed text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
