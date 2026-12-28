import { m, type HTMLMotionProps } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from './cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'dashed';

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  block?: boolean;
  children: ReactNode;
}

const variants: Record<Variant, string> = {
  primary:
    'bg-burgundy text-surface shadow-card transition-[background-color,box-shadow] active:bg-[color-mix(in_srgb,var(--color-burgundy)_86%,black)] active:shadow-none',
  secondary:
    'bg-surface text-burgundy border border-burgundy transition-colors active:bg-pale-rose',
  ghost: 'bg-transparent text-burgundy',
  dashed: 'bg-transparent text-burgundy border border-dashed border-burgundy/40',
};

export function Button({
  variant = 'primary',
  block = false,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <m.button
      type={type}
      whileTap={{ scale: 0.97 }}
      className={cn(
        'inline-flex min-h-12 items-center justify-center gap-2 rounded-[var(--radius-field)] px-5 text-[15px] font-semibold',
        'cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {children}
    </m.button>
  );
}
