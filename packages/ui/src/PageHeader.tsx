import { Bell, Droplet } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from './cn';

/** How far she scrolls before the header collapses (px). */
const COLLAPSE_AFTER = 24;
/** The open title size, and the smallest fitTitle may step down to (px). */
const TITLE_PX = 30;
const TITLE_MIN_PX = 22;

const ring =
  'focus:outline-none focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_18%,transparent)]';

export interface PageHeaderProps {
  title: ReactNode;
  /** One muted line under the title (text, or a small pill). */
  subtitle?: ReactNode;
  /** The compact cluster on the right: bell, avatar, ring, month arrows. */
  actions?: ReactNode;
  /** Announce title changes (the Calendar month). */
  titleLive?: boolean;
  /**
   * The page has 24 px side padding and the header reaches past it to the screen edges
   * (default). Pass false on a page without side padding.
   */
  bleed?: boolean;
  /**
   * For a title that can run long (the Today greeting with her name): step the open title down
   * from 30 px, one pixel at a time to no less than 22 px, until it fits on its one line.
   */
  fitTitle?: boolean;
  className?: string;
}

/**
 * The one header every tab uses. It starts at the safe area plus 12 px over a soft rose wash
 * (fading into the page below) * with a blurred glow and a faint dewdrop, so the top of the page has depth without clutter.
 * It is sticky: once she scrolls, the title shrinks to 20 px, the subtitle hides, and the wash
 * becomes a blurred solid with a hairline. Title and subtitle stay on one line.
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  titleLive,
  bleed = true,
  fitTitle = false,
  className,
}: PageHeaderProps) {
  const [collapsed, setCollapsed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // fitTitle: measure and shrink before paint, again when the width changes.
  useLayoutEffect(() => {
    const el = heading.current;
    if (!el) return;
    const fit = () => {
      el.style.fontSize = '';
      if (!fitTitle || collapsed) return;
      let px = TITLE_PX;
      el.style.fontSize = `${px}px`;
      while (el.scrollWidth > el.clientWidth && px > TITLE_MIN_PX) {
        px -= 1;
        el.style.fontSize = `${px}px`;
      }
    };
    fit();
    if (!fitTitle) return;
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [fitTitle, collapsed, title]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setCollapsed(!entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div
        ref={sentinel}
        aria-hidden="true"
        data-testid="page-header-sentinel"
        style={{ height: COLLAPSE_AFTER, marginBottom: -COLLAPSE_AFTER }}
      />
      <header
        data-testid="page-header"
        data-collapsed={collapsed ? 'true' : undefined}
        className={cn('sticky top-0 z-30 px-6', bleed && '-mx-6', className)}
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}
      >
        {/* Open: the rose wash, a blurred glow and a faint drop. Collapsed: blurred solid. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {/* The open wash reaches 64 px past the header and fades out, so there is no edge. */}
          <div
            className={cn(
              'absolute inset-x-0 top-0 -bottom-16 overflow-hidden bg-[linear-gradient(180deg,var(--color-rose)_0%,color-mix(in_srgb,var(--color-rose)_40%,transparent)_55%,transparent_100%)] [mask-image:linear-gradient(180deg,#000_55%,transparent_100%)] transition-opacity duration-300 motion-reduce:transition-none',
              collapsed && 'opacity-0',
            )}
          >
            <span className="absolute -top-20 -right-16 h-56 w-56 rounded-full bg-[#E9BFC6] opacity-45 blur-3xl" />
            <Droplet
              className="absolute -top-3 right-3 h-28 w-28 text-burgundy opacity-[0.06]"
              strokeWidth={1}
            />
          </div>
          <div
            className={cn(
              'absolute inset-0 border-b border-line bg-blush/90 opacity-0 backdrop-blur-md transition-opacity duration-300 motion-reduce:transition-none',
              collapsed && 'opacity-100',
            )}
          />
        </div>

        <div className={cn('relative flex items-center gap-3', collapsed ? 'pb-2' : 'pb-3')}>
          <div className="min-w-0 flex-1">
            <h1
              ref={heading}
              aria-live={titleLive ? 'polite' : undefined}
              className={cn(
                'type-headline truncate leading-[1.12] whitespace-nowrap text-plum transition-[font-size] duration-300 motion-reduce:transition-none',
                collapsed ? 'text-[20px]' : 'text-[30px]',
              )}
            >
              {title}
            </h1>
            {subtitle && (
              <div
                className={cn(
                  'mt-0.5 truncate text-[13.5px] whitespace-nowrap text-muted',
                  collapsed && 'hidden',
                )}
              >
                {subtitle}
              </div>
            )}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
        </div>
      </header>
    </>
  );
}

/** Reminders live behind this bell; a small dot shows when something is due today. */
export function HeaderBell({
  due,
  onPress,
  size = 'md',
}: {
  due: boolean;
  onPress: () => void;
  /** `lg`: a 48 px target (task 1.12 screens). Default 44 px keeps Today unchanged. */
  size?: 'md' | 'lg';
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label={due ? 'Reminders, something is due today' : 'Reminders'}
      className={cn(
        'relative flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/90 text-plum',
        size === 'lg' ? 'h-12 w-12' : 'h-11 w-11',
        ring,
      )}
    >
      <Bell className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
      {due && (
        <span
          data-testid="reminder-dot"
          aria-hidden="true"
          className={cn(
            'absolute h-[9px] w-[9px] rounded-full border-2 border-surface bg-gold',
            size === 'lg' ? 'end-[13px] top-[12px]' : 'end-[11px] top-[10px]',
          )}
        />
      )}
    </button>
  );
}

/** A 36 px avatar (her photo, else her initial) in a 44 px target that opens Me. */
export function HeaderAvatar({
  name,
  photo,
  onPress,
  size = 'md',
}: {
  name: string | null;
  photo?: string | null;
  onPress: () => void;
  /** `lg`: a 48 px target around the same 36 px picture (task 1.12 Lounge). Default 44 px. */
  size?: 'md' | 'lg';
}) {
  const initial = name?.trim().charAt(0).toUpperCase();
  return (
    <button
      type="button"
      onClick={onPress}
      aria-label="Open Me"
      data-testid="header-avatar"
      className={cn(
        'flex shrink-0 cursor-pointer items-center justify-center rounded-full',
        size === 'lg' ? 'h-12 w-12' : 'h-11 w-11',
        ring,
      )}
    >
      <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-pale-rose shadow-[0_0_0_2px_#fff,0_0_0_3px_var(--color-line)]">
        {photo ? (
          <img src={photo} alt="" className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden="true" className="type-headline text-[18px] text-burgundy">
            {initial ?? ''}
          </span>
        )}
      </span>
    </button>
  );
}

/** A small circular progress ring (36 px) with its value for screen readers. */
export function ProgressRing({
  done,
  total,
  label,
  size = 36,
}: {
  done: number;
  total: number;
  label: string;
  size?: number;
}) {
  const stroke = 3.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const share = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
  return (
    <span
      role="img"
      aria-label={label}
      data-testid="progress-ring"
      data-share={share.toFixed(2)}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center"
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-pale-rose)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-burgundy)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - share)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none"
        />
      </svg>
      <span aria-hidden="true" className="absolute text-[10.5px] font-bold text-burgundy">
        {done}/{total}
      </span>
    </span>
  );
}
