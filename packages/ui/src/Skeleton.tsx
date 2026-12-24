import { cn } from './cn';

export interface SkeletonProps {
  className?: string;
  /** Shown to screen readers once per loading region, e.g. "Loading your day". */
  label?: string;
}

/** Rose placeholder with a soft light sweep (transform only). Never a spinner. */
export function Skeleton({ className, label }: SkeletonProps) {
  return (
    <div
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('relative overflow-hidden rounded-[var(--radius-field)] bg-rose/70', className)}
    >
      <div className="absolute inset-0 bg-[image:var(--gradient-shimmer)] motion-safe:animate-shimmer" />
    </div>
  );
}
