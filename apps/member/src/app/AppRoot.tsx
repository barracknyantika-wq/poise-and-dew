import { displayName } from '@poise/shared';
import { useCallback, useEffect, useState } from 'react';
import { AuthNavigator } from '../auth/AuthNavigator';
import { useAuth } from '../auth/AuthProvider';
import { NewPassword } from '../auth/screens/CodeAndPassword';
import { PhotoStep } from '../screens/PhotoStep';
import { WelcomeAboard } from '../screens/WelcomeAboard';
import { WelcomeSurvey } from '../screens/WelcomeSurvey';
import { AppShell } from './AppShell';
import { LoadingScreen } from './LoadingScreen';
import { markSplashShown, shouldShowSplash, useAppReady } from './splash';
import { TimeOfDayBackdrop } from './TimeOfDayBackdrop';
import { useNow } from './useNow';

/**
 * The route guard and first-screen logic.
 * No session: only the sign in flow. With a session: a new password if she is recovering, then
 * (first time) the Welcome screen, the Add your photo step and the welcome survey, otherwise
 * the app. There is no
 * analytics question: analytics stays off until she turns it on in Me (task 1.11).
 */
export function AppRoot() {
  const auth = useAuth();
  const now = useNow();
  const fontsReady = useAppReady();
  const [splash, setSplash] = useState(shouldShowSplash);
  const [revealed, setRevealed] = useState(() => !splash);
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
    } else if (auth.welcomed === false) {
      content = (
        <WelcomeAboard
          name={displayName(auth.user?.name) || null}
          onBegin={() => void auth.markWelcomed()}
        />
      );
    } else if (auth.photoStepSeen === false) {
      content = (
        <PhotoStep
          name={displayName(auth.user?.name) || null}
          now={now}
          onDone={() => void auth.markPhotoStepSeen()}
        />
      );
    } else if (auth.surveyCompleted === false) {
      // Finishing saves her answers and marks the survey done, which opens Today.
      content = <WelcomeSurvey />;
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
