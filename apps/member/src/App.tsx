import { MotionProvider } from '@poise/ui';
import { AppRoot } from './app/AppRoot';
import { ErrorBoundary } from './app/ErrorBoundary';
import type { ServicesResult } from './app/services';
import { AuthProvider } from './auth/AuthProvider';
import { NotConfigured } from './auth/screens/Consent';
import { LoungeProvider } from './lounge/LoungeProvider';
import { SurveyProvider } from './survey/SurveyProvider';
import { AccountProvider } from './account/AccountProvider';
import { AvatarProvider } from './avatar/AvatarProvider';

export default function App({ services }: { services: ServicesResult }) {
  return (
    <ErrorBoundary>
      <MotionProvider>
        {services.ok ? (
          <AuthProvider
            api={services.services.api}
            store={services.services.store}
            googleSignIn={services.services.googleSignIn}
          >
            <SurveyProvider api={services.services.survey} store={services.services.store}>
              <LoungeProvider api={services.services.lounge}>
                <AccountProvider api={services.services.account}>
                  <AvatarProvider api={services.services.avatar} store={services.services.store}>
                    <AppRoot />
                  </AvatarProvider>
                </AccountProvider>
              </LoungeProvider>
            </SurveyProvider>
          </AuthProvider>
        ) : (
          <NotConfigured variable={services.missingVariable} />
        )}
      </MotionProvider>
    </ErrorBoundary>
  );
}
