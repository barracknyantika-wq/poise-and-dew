import { m } from 'motion/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

type Tone = 'surface' | 'burgundy' | 'rose';

const tones: Record<Tone, string> = {
  surface: 'bg-[image:var(--gradient-card)] border border-line/80 shadow-card text-plum',
  burgundy: 'bg-burgundy text-surface shadow-lift',
  rose: 'bg-rose text-plum',
};

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: Tone;
  children: ReactNode;
}

/** A soft, layered card. Use `PressableCard` when the whole card is a control. */
export function Card({ tone = 'surface', className, children, ...rest }: CardProps) {
  return (
    <div className={cn('rounded-[var(--radius-card)]', tones[tone], className)} {...rest}>
      {children}
    </div>
  );
}

export interface PressableCardProps {
  tone?: Tone;
  className?: string;
  onPress?: () => void;
  'aria-label'?: string;
  children: ReactNode;
}

export function PressableCard({
  tone = 'surface',
  className,
  onPress,
  children,
  ...aria
}: PressableCardProps) {
  return (
    <m.button
      type="button"
      onClick={onPress}
      whileTap={{ scale: 0.98 }}
      className={cn(
        'block w-full cursor-pointer text-start rounded-[var(--radius-card)]',
        tones[tone],
        className,
      )}
      {...aria}
    >
      {children}
    </m.button>
  );
}
