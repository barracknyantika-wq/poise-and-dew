import { CLIENT_ICONS, NavIcon, cn } from '@poise/ui';
import type { ReactNode } from 'react';

/** The client's community icon in a soft round badge. */
export function CommunityBadge({ size = 64, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-pale-rose text-burgundy shadow-[0_0_0_8px_var(--color-blush)]',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <NavIcon src={CLIENT_ICONS.community} size={Math.round(size * 0.53)} active={false} />
    </span>
  );
}

/** One benefit line with a small round icon. */
export function Benefit({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 text-[14px] text-plum">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E3ECDD] text-[#3F5A38]"
      >
        {icon}
      </span>
      {children}
    </li>
  );
}

/** A round tick box with a label; the whole row is the 44 px target. */
export function AgreeBox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-[13.5px] leading-snug text-plum">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-[22px] w-[22px] shrink-0 cursor-pointer rounded-full accent-[var(--color-burgundy)]"
      />
      <span>{children}</span>
    </label>
  );
}
