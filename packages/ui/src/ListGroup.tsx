import { ChevronRight } from 'lucide-react';
import { m } from 'motion/react';
import type { ReactNode } from 'react';
import { cn } from './cn';

/** A titled group of rows on one soft card, like a settings section. */
export function ListGroup({
  title,
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={className} aria-label={title}>
      {title && <h2 className="type-eyebrow mb-2 ps-1 text-muted">{title}</h2>}
      <ul className="divide-y divide-line/80 overflow-hidden rounded-[var(--radius-card)] border border-line/80 bg-[image:var(--gradient-card)] shadow-card">
        {children}
      </ul>
    </section>
  );
}

export interface ListRowProps {
  icon?: ReactNode;
  label: string;
  detail?: string;
  /** Right side text (e.g. "10 PM to 7 AM"). */
  value?: string;
  /** Custom right side control (e.g. a Switch). Replaces the chevron. */
  trailing?: ReactNode;
  onPress?: () => void;
  tone?: 'default' | 'accent' | 'danger';
}

function Chevron() {
  return <ChevronRight aria-hidden="true" className="h-4 w-4 text-muted/60" strokeWidth={2} />;
}

/**
 * A row: optional icon tile, label (and detail), and a value, chevron or custom control.
 * Pressable rows scale gently on press.
 */
export function ListRow({
  icon,
  label,
  detail,
  value,
  trailing,
  onPress,
  tone = 'default',
}: ListRowProps) {
  const content = (
    <>
      {icon && (
        <span
          aria-hidden="true"
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
            tone === 'danger'
              ? 'bg-danger-soft text-danger'
              : tone === 'accent'
                ? 'bg-burgundy/10 text-burgundy'
                : 'bg-pale-rose text-burgundy',
          )}
        >
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'type-label block',
            tone === 'danger' ? 'text-danger' : tone === 'accent' ? 'text-burgundy' : 'text-plum',
          )}
        >
          {label}
        </span>
        {detail && <span className="type-meta block text-muted">{detail}</span>}
      </span>
      {value && <span className="type-meta shrink-0 text-muted">{value}</span>}
      {trailing ?? (onPress && <Chevron />)}
    </>
  );

  if (onPress && !trailing) {
    return (
      <li>
        <m.button
          type="button"
          onClick={onPress}
          whileTap={{ scale: 0.985 }}
          className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2 text-start"
        >
          {content}
        </m.button>
      </li>
    );
  }
  return <li className="flex min-h-14 items-center gap-3 px-4 py-1">{content}</li>;
}
