import { cn } from './cn';

export interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name, e.g. "Visit reminders". */
  label: string;
  className?: string;
}

/**
 * iOS-style switch. The track colour cross-fades with an opacity layer and the thumb slides with
 * a transform, so nothing but transform/opacity animates. Plain CSS transitions (not motion) so
 * the drawing always matches `checked`, even when the state arrives before motion's lazily loaded
 * features (task 1.10). The 48 px hit area is larger than the 46 x 28 visual.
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
        'relative inline-flex h-12 w-14 shrink-0 cursor-pointer items-center justify-center',
        className,
      )}
    >
      <span className="relative block h-7 w-[46px] overflow-hidden rounded-full bg-line">
        <span
          aria-hidden="true"
          data-track-on={checked ? 'true' : 'false'}
          className={cn(
            'absolute inset-0 rounded-full bg-burgundy transition-opacity duration-200 motion-reduce:transition-none',
            checked ? 'opacity-100' : 'opacity-0',
          )}
        />
        <span
          aria-hidden="true"
          className={cn(
            'absolute top-[3px] left-[3px] block h-[22px] w-[22px] rounded-full bg-surface shadow-card transition-transform duration-300 ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none',
            checked ? 'translate-x-[18px]' : 'translate-x-0',
          )}
        />
      </span>
    </button>
  );
}
