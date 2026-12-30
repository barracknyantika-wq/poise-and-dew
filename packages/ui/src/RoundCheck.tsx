import type { ReactNode } from 'react';
import { TickDot } from './TickDot';
import { cn } from './cn';

export interface RoundCheckProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** The visible label; it is also the checkbox's accessible name. */
  children: ReactNode;
  className?: string;
}

/**
 * A labelled checkbox drawn as the round design tick. A real <input type="checkbox"> sits
 * under the 44 px tick area (transparent), so the name, checked state, keyboard and form
 * behaviour are the browser's own.
 */
export function RoundCheck({ checked, onChange, children, className }: RoundCheckProps) {
  return (
    <label
      className={cn(
        'flex min-h-11 cursor-pointer items-start gap-1 text-[13.5px] leading-snug text-plum',
        className,
      )}
    >
      <span className="relative -ml-[11px] inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-burgundy">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="absolute inset-0 m-0 h-full w-full cursor-pointer appearance-none rounded-full opacity-0"
        />
        <TickDot checked={checked} />
      </span>
      <span className="pt-[13px] pb-2">{children}</span>
    </label>
  );
}
