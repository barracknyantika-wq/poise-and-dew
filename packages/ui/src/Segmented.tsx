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
}

/** Tabs-like segmented control with a burgundy pill that glides to the selection. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: SegmentedProps<T>) {
  const pillId = useId();
  return (
    <div
      role="tablist"
      aria-label={label}
      className={cn('flex rounded-full border border-line bg-surface p-1 shadow-card', className)}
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
              'relative flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full text-[15px] font-semibold transition-colors duration-200',
              active ? 'text-surface' : 'text-plum',
            )}
          >
            {active && (
              <m.span
                layoutId={pillId}
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-burgundy"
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
