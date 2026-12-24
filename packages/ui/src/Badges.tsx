import type { ReactNode } from 'react';
import { cn } from './cn';
import { DROP_PATH } from './drop-shape';

export type Tone = 'burgundy' | 'sage' | 'gold' | 'rose' | 'onDark';

const badgeTones: Record<Tone, string> = {
  burgundy: 'bg-burgundy/12 text-burgundy',
  sage: 'bg-sage/15 text-sage',
  gold: 'bg-gold/15 text-gold',
  rose: 'bg-pale-rose text-burgundy',
  onDark: 'bg-surface/15 text-surface',
};

/** Round icon badge, tinted by tone. */
export function IconBadge({
  tone = 'burgundy',
  size = 40,
  children,
  className,
}: {
  tone?: Tone;
  size?: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full',
        badgeTones[tone],
        className,
      )}
      style={{ width: size, height: size }}
    >
      {children}
    </span>
  );
}

const chipTones: Record<Tone, string> = {
  burgundy: 'bg-burgundy text-surface',
  // Sage and gold text are mixed toward plum so 11 px labels pass WCAG AA on their tints.
  sage: 'bg-sage/15 text-[color-mix(in_srgb,var(--color-sage)_55%,var(--color-plum))]',
  gold: 'bg-gold/15 text-[color-mix(in_srgb,var(--color-gold)_50%,var(--color-plum))]',
  rose: 'bg-pale-rose text-burgundy',
  onDark: 'bg-surface text-burgundy',
};

/** Small status pill ("Upcoming", "Done"). */
export function StatusChip({ tone = 'rose', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold tracking-[0.04em]',
        chipTones[tone],
      )}
    >
      {children}
    </span>
  );
}

export type EventKind = 'visit' | 'routine' | 'me';

/**
 * Tiny calendar marks, each a distinct shape so they read without colour:
 * visit = a dewdrop, routine = a ring, me time = a four-point sparkle.
 */
export function EventMark({
  kind,
  size = 7,
  className,
}: {
  kind: EventKind;
  size?: number;
  className?: string;
}) {
  if (kind === 'visit') {
    return (
      <svg
        viewBox="0 0 88 112"
        aria-hidden="true"
        className={cn('text-burgundy', className)}
        style={{ width: size, height: size * 1.27 }}
      >
        <path d={DROP_PATH} fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'routine') {
    return (
      <svg
        viewBox="0 0 10 10"
        aria-hidden="true"
        className={cn('text-sage', className)}
        style={{ width: size, height: size }}
      >
        <circle cx="5" cy="5" r="3.6" fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 10 10"
      aria-hidden="true"
      className={cn('text-gold', className)}
      style={{ width: size + 1, height: size + 1 }}
    >
      <path
        d="M5 0 C5.6 3.4 6.6 4.4 10 5 C6.6 5.6 5.6 6.6 5 10 C4.4 6.6 3.4 5.6 0 5 C3.4 4.4 4.4 3.4 5 0 Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Large avatar: an initial (or photo) inside a burgundy-to-gold ring. */
export function AvatarRing({
  name,
  photo,
  size = 96,
}: {
  name: string;
  photo?: string;
  size?: number;
}) {
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <span
      aria-hidden="true"
      className="relative block shrink-0 rounded-full p-[3px] shadow-lift"
      style={{
        width: size,
        height: size,
        background:
          'conic-gradient(from 210deg, var(--color-burgundy), var(--color-gold), var(--color-rose), var(--color-burgundy))',
      }}
    >
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-[3px] border-blush bg-pale-rose">
        {photo ? (
          <img src={photo} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="type-accent text-burgundy" style={{ fontSize: size * 0.44 }}>
            {initial}
          </span>
        )}
      </span>
    </span>
  );
}
