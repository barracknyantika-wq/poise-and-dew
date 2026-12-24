import type { SVGProps } from 'react';

/** Line-art camellia: five outer petals, an inner bloom, and stamens. Uses currentColor. */
export function CamelliaMark({ strokeWidth = 1.6, ...props }: SVGProps<SVGSVGElement>) {
  const outer = [0, 72, 144, 216, 288];
  const inner = [36, 108, 180, 252, 324];
  return (
    <svg viewBox="0 0 120 120" fill="none" aria-hidden="true" {...props}>
      <g
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {outer.map((deg) => (
          <path
            key={`o${deg}`}
            transform={`rotate(${deg} 60 60)`}
            d="M60 58 C44 50 40 28 52 18 C56 15 64 15 68 18 C80 28 76 50 60 58 Z"
          />
        ))}
        {inner.map((deg) => (
          <path
            key={`i${deg}`}
            transform={`rotate(${deg} 60 60)`}
            d="M60 58 C52 52 51 40 57 35 C59 34 61 34 63 35 C69 40 68 52 60 58 Z"
          />
        ))}
        <circle cx="60" cy="60" r="6" />
        <path d="M60 54v-4M65 57l3-3M55 57l-3-3" />
      </g>
    </svg>
  );
}

/** A single camellia petal, used for the drifting petals at 100%. */
export function Petal(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 20 24" aria-hidden="true" {...props}>
      <path d="M10 23 C3 19 1 10 5 4 C7 1 13 1 15 4 C19 10 17 19 10 23 Z" fill="currentColor" />
      <path
        d="M10 21 C9 15 9.5 9 11 5"
        stroke="var(--color-surface)"
        strokeOpacity="0.35"
        strokeWidth="1"
        fill="none"
      />
    </svg>
  );
}
