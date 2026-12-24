import { SplashArt } from '../app/LoadingScreen';

/** The loading screen's final frame, as in the design (used for the ?screen=splash capture). */
export function Splash() {
  return (
    <div role="img" aria-label="Poise and Dew. Your beauty, on schedule.">
      <SplashArt mode="static" />
    </div>
  );
}
