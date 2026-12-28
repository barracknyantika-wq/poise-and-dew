/** Shared values for the signed-out photo scene (kept apart so components hot-reload). */

/** Height classes shared with the sheet spacer so both move together. */
export const HERO_HEIGHT = {
  open: 'h-[55dvh]',
  compact: 'h-[calc(env(safe-area-inset-top)+5.5rem)]',
} as const;
export const HERO_TRANSITION =
  'transition-[height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none';

/** The serif line over the photo, one per screen. */
export const HEADLINES: Record<'welcome' | 'sign_in' | 'sign_up' | 'forgot' | 'verify', string> = {
  welcome: 'Your beauty, beautifully planned',
  sign_in: 'Welcome back',
  sign_up: 'Begin your ritual',
  forgot: "Let's get you back in",
  verify: 'Almost there',
};
