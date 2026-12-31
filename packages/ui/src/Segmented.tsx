import { m } from 'motion/react';
import { useId } from 'react';
import { cn } from './cn';
import { spring } from './motion';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
  /** `solid` (default): burgundy pill. `soft`: white pill on a pale rose track (Today tabs). */
  variant?: 'solid' | 'soft';
  /** `lg`: 48 px segments (task 1.10 screens). Default `md` keeps 44 px. */
  size?: 'md' | 'lg';
}

/** Tabs-like segmented control with a burgundy pill that glides to the selection. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
  variant = 'solid',
  size = 'md',
}: SegmentedProps<T>) {
  const pillId = useId();
  const soft = variant === 'soft';
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn(
        'flex rounded-full p-1',
        soft ? 'gap-0.5 bg-[#F1E4E2]' : 'border border-line bg-surface shadow-card',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative flex flex-1 cursor-pointer items-center justify-center rounded-full font-semibold transition-colors duration-200',
              size === 'lg' ? 'min-h-12' : 'min-h-11',
              soft ? 'text-[13.5px]' : 'text-[15px]',
              active ? (soft ? 'text-plum' : 'text-surface') : soft ? 'text-muted' : 'text-plum',
            )}
          >
            {active && (
              <m.span
                layoutId={pillId}
                aria-hidden="true"
                className={cn(
                  'absolute inset-0 rounded-full',
                  soft ? 'bg-surface shadow-[0_2px_8px_rgba(59,34,48,0.1)]' : 'bg-burgundy',
                )}
                transition={spring}
              />
            )}
            <span className="relative">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
