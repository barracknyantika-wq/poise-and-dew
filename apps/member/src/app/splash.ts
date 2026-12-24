import { useEffect, useState } from 'react';
import { splashParam } from './devParams';

/** Length of the full intro animation (drop, ripples, wordmark, dots). */
export const INTRO_MS = 2600;
/** Reduced motion: the static frame stays at least this long before it may leave. */
export const REDUCED_MIN_MS = 700;
/** Fade out once the intro is done and the app is ready. */
export const EXIT_MS = 350;

export type SplashPhase = 'intro' | 'hold' | 'exit' | 'done';

/**
 * intro  -> plays once (INTRO_MS, or REDUCED_MIN_MS under reduced motion)
 * hold   -> intro finished but the app is not ready: idle loop until it is
 * exit   -> fading out (EXIT_MS)
 * done   -> unmount
 */
export function useSplashPhase({
  ready,
  reduced,
}: {
  ready: boolean;
  reduced: boolean;
}): SplashPhase {
  const [introDone, setIntroDone] = useState(false);
  const [exitDone, setExitDone] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setIntroDone(true), reduced ? REDUCED_MIN_MS : INTRO_MS);
    return () => window.clearTimeout(id);
    // The intro length is fixed at mount; changing motion preference mid-intro does not restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exiting = introDone && ready;
  useEffect(() => {
    if (!exiting) return;
    const id = window.setTimeout(() => setExitDone(true), EXIT_MS);
    return () => window.clearTimeout(id);
  }, [exiting]);

  if (!introDone) return 'intro';
  if (!ready) return 'hold';
  return exitDone ? 'done' : 'exit';
}

// ---- Cold start only -------------------------------------------------------------------------
// The web layer boots once per cold start. Returning from the background (Capacitor resume)
// keeps this module in memory, so the flag stays set and the splash does not replay.
let shownThisBoot = false;

export function shouldShowSplash(): boolean {
  if (shownThisBoot) return false;
  const forced = splashParam(); // dev/capture only: ?splash=1 forces it, ?splash=0 skips it
  if (forced !== null) return forced;
  return true;
}

export function markSplashShown(): void {
  shownThisBoot = true;
}

/** Test helper: simulate a fresh cold start. */
export function resetSplashForTests(): void {
  shownThisBoot = false;
}

// ---- App readiness ---------------------------------------------------------------------------
/** True once the app can be shown: fonts loaded now; session and first data join in tasks 1.4 and 3.x. */
export function useAppReady(): boolean {
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !document.fonts);
  useEffect(() => {
    if (ready) return;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [ready]);
  return ready;
}
