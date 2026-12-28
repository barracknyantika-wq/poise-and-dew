import { useCallback, useEffect, useState } from 'react';
import { AuthNavigator } from '../auth/AuthNavigator';
import { useAuth } from '../auth/AuthProvider';
import { NewPassword } from '../auth/screens/CodeAndPassword';
import { AnalyticsConsent } from '../auth/screens/Consent';
import { WelcomeSurvey } from '../screens/WelcomeSurvey';
import { AppShell } from './AppShell';
import { LoadingScreen } from './LoadingScreen';
import { markSplashShown, shouldShowSplash, useAppReady } from './splash';
import { TimeOfDayBackdrop } from './TimeOfDayBackdrop';
import { useNow } from './useNow';

/**
 * The route guard and first-screen logic.
 * No session: only the sign in flow. With a session: a new password if she is recovering, then
 * (first time) analytics consent and the welcome survey, otherwise the app.
 */
export function AppRoot() {
  const auth = useAuth();
  const now = useNow();
  const fontsReady = useAppReady();
  const [splash, setSplash] = useState(shouldShowSplash);
  const [revealed, setRevealed] = useState(() => !splash);
  // The survey shell does not save yet (task 3.1): skipping it lasts for this member's session,
  // and resets on sign out because it is keyed to her id.
  const [deferredFor, setDeferredFor] = useState<string | null>(null);
  const surveyDeferred = auth.user !== null && deferredFor === auth.user.id;
  const deferSurvey = () => setDeferredFor(auth.user?.id ?? null);
  useEffect(() => {
    if (splash) markSplashShown();
  }, [splash]);
  const onReveal = useCallback(() => setRevealed(true), []);
  const onSplashDone = useCallback(() => setSplash(false), []);

  const ready = fontsReady && auth.ready;
  const showContent = revealed || (!splash && ready);

  let content = null;
  if (ready) {
    if (auth.status === 'signed_out') {
      content = <AuthNavigator />;
    } else if (auth.recovering) {
      content = <NewPassword />;
    } else if (auth.surveyCompleted === false && !surveyDeferred && auth.analyticsChoice === null) {
      content = <AnalyticsConsent />;
    } else if (auth.surveyCompleted === false && !surveyDeferred) {
      content = <WelcomeSurvey onSkip={deferSurvey} onContinue={deferSurvey} />;
    } else {
      content = <AppShell now={now} />;
    }
  }

  return (
    <>
      <TimeOfDayBackdrop now={now} />
      {splash && <LoadingScreen ready={ready} onReveal={onReveal} onDone={onSplashDone} />}
      {showContent && content}
    </>
  );
}
