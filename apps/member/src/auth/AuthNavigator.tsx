import { AnimatePresence } from 'motion/react';
import { useState } from 'react';
import type { CodeKind } from './api';
import { AuthScene } from './AuthScene';
import { SESSION_ENDED_NOTICE, useAuth } from './AuthProvider';
import { ForgotPassword, VerifyCode } from './screens/CodeAndPassword';
import { LegalPlaceholder } from './screens/Consent';
import { SignIn } from './screens/SignIn';
import { SignUp } from './screens/SignUp';
import { Welcome } from './screens/Welcome';

type EntryName = 'welcome' | 'sign_in' | 'sign_up';
type AuthRoute =
  | { name: 'welcome' }
  | { name: 'sign_in' }
  | { name: 'sign_up' }
  | { name: 'verify'; email: string; kind: CodeKind; back: 'sign_in' | 'sign_up' | 'forgot' }
  | { name: 'forgot'; email: string }
  | { name: 'legal'; kind: 'privacy' | 'terms'; back: EntryName };

const entry = (name: EntryName): AuthRoute =>
  name === 'welcome'
    ? { name: 'welcome' }
    : name === 'sign_in'
      ? { name: 'sign_in' }
      : { name: 'sign_up' };

/** The signed-out screens. Every app screen sits behind the guard in AppRoot. */
export function AuthNavigator() {
  const { notice } = useAuth();
  // After the server ends a session we explain why on Sign in; otherwise start at Welcome
  // (which also shows other notices, such as "your account has been deleted").
  const [route, setRoute] = useState<AuthRoute>(() =>
    notice === SESSION_ENDED_NOTICE ? { name: 'sign_in' } : { name: 'welcome' },
  );
  const legal = (kind: 'privacy' | 'terms', back: EntryName) => () =>
    setRoute({ name: 'legal', kind, back });

  if (route.name === 'legal') {
    return (
      <LegalPlaceholder
        key={`legal-${route.kind}`}
        kind={route.kind}
        onBack={() => setRoute(entry(route.back))}
      />
    );
  }

  // Welcome is its own full-bleed portrait (task 1.7); the others continue it: the same photo under a frosted sheet.
  if (route.name === 'welcome') {
    return (
      <Welcome
        onCreateAccount={() => setRoute({ name: 'sign_up' })}
        onSignIn={() => setRoute({ name: 'sign_in' })}
        onOpenPrivacy={legal('privacy', 'welcome')}
        onOpenTerms={legal('terms', 'welcome')}
      />
    );
  }

  // The chevron at the top of the photo goes one step back.
  const back =
    route.name === 'verify'
      ? () =>
          setRoute(
            route.back === 'forgot' ? { name: 'forgot', email: route.email } : entry(route.back),
          )
      : route.name === 'forgot'
        ? () => setRoute({ name: 'sign_in' })
        : () => setRoute({ name: 'welcome' });

  return (
    <AuthScene onBack={back}>
      <AnimatePresence mode="wait" initial={false}>
        {route.name === 'sign_in' && (
          <SignIn
            key="sign_in"
            onCreateAccount={() => setRoute({ name: 'sign_up' })}
            onForgotPassword={(email) => setRoute({ name: 'forgot', email })}
            onNeedsCode={(email) =>
              setRoute({ name: 'verify', email, kind: 'signup', back: 'sign_in' })
            }
            onOpenPrivacy={legal('privacy', 'sign_in')}
            onOpenTerms={legal('terms', 'sign_in')}
          />
        )}
        {route.name === 'sign_up' && (
          <SignUp
            key="sign_up"
            onSignIn={() => setRoute({ name: 'sign_in' })}
            onCodeSent={(email) =>
              setRoute({ name: 'verify', email, kind: 'signup', back: 'sign_up' })
            }
            onOpenPrivacy={legal('privacy', 'sign_up')}
            onOpenTerms={legal('terms', 'sign_up')}
          />
        )}
        {route.name === 'verify' && (
          <VerifyCode
            key={`verify-${route.kind}`}
            email={route.email}
            kind={route.kind}
            onBack={() =>
              setRoute(
                route.back === 'forgot'
                  ? { name: 'forgot', email: route.email }
                  : entry(route.back),
              )
            }
          />
        )}
        {route.name === 'forgot' && (
          <ForgotPassword
            key="forgot"
            initialEmail={route.email}
            onCodeSent={(email) =>
              setRoute({ name: 'verify', email, kind: 'recovery', back: 'forgot' })
            }
            onBack={() => setRoute({ name: 'sign_in' })}
          />
        )}
      </AnimatePresence>
    </AuthScene>
  );
}
