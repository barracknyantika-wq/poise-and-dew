import { DROP_PATH, DROP_VIEWBOX } from '@poise/ui';

/**
 * Static final frame of the loading screen, as in the design. The animated version is
 * task 1.2 (from docs/design/SplashScreen.tsx once it is in the repo).
 */
export function Splash() {
  return (
    <div
      role="img"
      aria-label="Poise and Dew. Your beauty, on schedule."
      className="relative flex min-h-dvh flex-col items-center justify-center bg-[linear-gradient(180deg,var(--color-blush)_0%,var(--color-rose)_100%)] px-6"
    >
      <div className="relative flex flex-col items-center" aria-hidden="true">
        <svg viewBox={`0 0 ${DROP_VIEWBOX.width} ${DROP_VIEWBOX.height}`} className="h-28 w-[88px]">
          <defs>
            <linearGradient id="splash-drop" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-burgundy)" stopOpacity="0.55" />
              <stop offset="100%" stopColor="var(--color-burgundy)" />
            </linearGradient>
          </defs>
          <path d={DROP_PATH} fill="url(#splash-drop)" />
          <ellipse cx="30" cy="70" rx="4" ry="9" fill="var(--color-surface)" opacity="0.4" />
        </svg>
        <svg viewBox="0 0 220 60" className="-mt-4 w-[220px]">
          <ellipse
            cx="110"
            cy="30"
            rx="108"
            ry="26"
            fill="none"
            stroke="var(--color-burgundy)"
            strokeOpacity="0.18"
            strokeWidth="1.5"
          />
          <ellipse
            cx="110"
            cy="30"
            rx="70"
            ry="16"
            fill="none"
            stroke="var(--color-burgundy)"
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />
          <ellipse
            cx="110"
            cy="30"
            rx="32"
            ry="8"
            fill="none"
            stroke="var(--color-burgundy)"
            strokeWidth="2"
          />
        </svg>
      </div>
      <p className="mt-8 font-serif text-[44px] leading-none text-burgundy">Poise and Dew</p>
      <p className="mt-3 text-[12px] font-semibold tracking-[0.2em] text-plum/80">
        YOUR BEAUTY, ON SCHEDULE
      </p>
      <div
        className="absolute bottom-[calc(env(safe-area-inset-bottom)+3rem)] flex gap-1.5"
        aria-hidden="true"
      >
        <span className="h-1.5 w-1.5 bg-burgundy/30" />
        <span className="h-1.5 w-1.5 bg-burgundy/50" />
        <span className="h-1.5 w-1.5 bg-burgundy" />
      </div>
    </div>
  );
}
