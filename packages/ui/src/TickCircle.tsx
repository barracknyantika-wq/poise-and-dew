import { TickDot } from './TickDot';
import { cn } from './cn';

export interface TickCircleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name, e.g. "SPF 30+". */
  label: string;
  className?: string;
}

/** Round tick for routine steps: a 44 px target around the 22 px design tick. */
export function TickCircle({ checked, onChange, label, className }: TickCircleProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full',
        className,
      )}
    >
      <TickDot checked={checked} />
    </button>
  );
}
