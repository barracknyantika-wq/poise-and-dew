import { m } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from './cn';
import { popSpring } from './motion';

export interface ChipProps {
  children: ReactNode;
  /** Selectable chips toggle; display chips (no onToggle) are static labels. */
  selected?: boolean;
  onToggle?: (next: boolean) => void;
  className?: string;
}

export function Chip({ children, selected = false, onToggle, className }: ChipProps) {
  const base = 'inline-flex items-center rounded-full px-3.5 text-[13px] font-semibold';
  if (!onToggle) {
    return (
      <span className={cn(base, 'min-h-7 bg-pale-rose text-burgundy', className)}>{children}</span>
    );
  }
  return (
    <m.button
      type="button"
      aria-pressed={selected}
      onClick={() => onToggle(!selected)}
      whileTap={{ scale: 0.94 }}
      animate={{ scale: selected ? [1, 1.06, 1] : 1 }}
      transition={popSpring}
      className={cn(
        base,
        'min-h-11 cursor-pointer border',
        selected ? 'bg-burgundy text-surface border-burgundy' : 'bg-surface text-plum border-line',
        className,
      )}
    >
      {children}
    </m.button>
  );
}
