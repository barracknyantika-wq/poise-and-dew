import { TickDot } from './TickDot';
import { cn } from './cn';

export interface TickCircleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name, e.g. "SPF 30+". */
  label: string;
  className?: string;
  /** `lg`: a 48 px target (task 1.12 checklist). Default `md` keeps 44 px. */
  size?: 'md' | 'lg';
}

/** Round tick for routine steps: a 44 px target around the 22 px design tick. */
export function TickCircle({ checked, onChange, label, className, size = 'md' }: TickCircleProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full',
        size === 'lg' ? 'h-12 w-12' : 'h-11 w-11',
        className,
      )}
    >
      <TickDot checked={checked} />
    </button>
  );
}
