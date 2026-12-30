import { useEffect, useReducer } from 'react';
import { initialWelcomeTimer, isRunning, welcomeTimer } from './welcomeTimer';

/** How often the clock is read while running (the bar itself is a CSS animation). */
const TICK_MS = 100;

/**
 * Runs the Welcome autoplay clock. It holds while the app is in the background (the WebView
 * fires visibilitychange when Android pauses the app) and stops when Welcome unmounts.
 */
export function useWelcomeAutoplay(count: number, reduced: boolean) {
  const [state, dispatch] = useReducer(welcomeTimer, undefined, () =>
    initialWelcomeTimer(count, reduced),
  );
  const running = isRunning(state);

  useEffect(() => {
    dispatch({ type: 'reduced', value: reduced });
  }, [reduced]);

  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const id = window.setInterval(() => {
      const t = Date.now();
      dispatch({ type: 'tick', dt: t - last });
      last = t;
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    const sync = () => dispatch({ type: document.hidden ? 'hold' : 'release', reason: 'hidden' });
    const away = () => dispatch({ type: 'hold', reason: 'away' });
    const back = () => dispatch({ type: 'release', reason: 'away' });
    sync();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', away);
    window.addEventListener('pageshow', back);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pagehide', away);
      window.removeEventListener('pageshow', back);
    };
  }, []);

  return { state, dispatch, running };
}
