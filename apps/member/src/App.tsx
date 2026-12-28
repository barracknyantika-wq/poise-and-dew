import { MotionProvider } from '@poise/ui';
import { AppRoot } from './app/AppRoot';
import { ErrorBoundary } from './app/ErrorBoundary';
import type { ServicesResult } from './app/services';
import { AuthProvider } from './auth/AuthProvider';
import { NotConfigured } from './auth/screens/Consent';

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
            <AppRoot />
          </AuthProvider>
        ) : (
          <NotConfigured variable={services.missingVariable} />
        )}
      </MotionProvider>
    </ErrorBoundary>
  );
}
