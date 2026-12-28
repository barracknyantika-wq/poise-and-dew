import { useId, type SVGProps } from 'react';
import { DROP_PATH, DROP_VIEWBOX } from './drop-shape';

/**
 * The brand dewdrop as a small static mark: a soft rose-to-burgundy drop with
 * a highlight. Used where the app once drew a camellia (empty states, footer).
 */
export function DewdropMark(props: SVGProps<SVGSVGElement>) {
  const id = useId();
  return (
    <svg viewBox={`0 0 ${DROP_VIEWBOX.width} ${DROP_VIEWBOX.height}`} aria-hidden="true" {...props}>
      <defs>
        <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="var(--color-pale-rose)" />
          <stop
            offset="0.55"
            stopColor="color-mix(in srgb, var(--color-burgundy) 45%, var(--color-rose))"
          />
          <stop offset="1" stopColor="var(--color-burgundy)" />
        </linearGradient>
      </defs>
      <path d={DROP_PATH} fill={`url(#${id}-fill)`} />
      <path
        d="M28 66 C27 80 35 90 47 93"
        fill="none"
        stroke="white"
        strokeOpacity="0.7"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}
