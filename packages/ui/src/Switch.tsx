import { m } from 'motion/react';
import { spring } from './motion';
import { cn } from './cn';

export interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name, e.g. "Visit reminders". */
  label: string;
  className?: string;
}

/**
 * iOS-style switch. The track colour cross-fades with an opacity layer and the
 * thumb springs with a transform, so nothing but transform/opacity animates.
 * The 44 px hit area is larger than the 52×32 visual.
 */
export function Switch({ checked, onChange, label, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-11 w-14 shrink-0 cursor-pointer items-center justify-center',
        className,
      )}
    >
      <span className="relative block h-8 w-[52px] overflow-hidden rounded-full bg-line">
        <m.span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-burgundy"
          initial={false}
          animate={{ opacity: checked ? 1 : 0 }}
          transition={{ duration: 0.2 }}
        />
        <m.span
          aria-hidden="true"
          className="absolute top-1 left-1 block h-6 w-6 rounded-full bg-surface shadow-card"
          initial={false}
          animate={{ x: checked ? 20 : 0 }}
          transition={spring}
        />
      </span>
    </button>
  );
}
