import { InlineAlert, PasswordField, TextField } from '@poise/ui';
import { Lock, Mail } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { AuthProblem } from '../api';
import { useAuth } from '../AuthProvider';
import { SheetPage } from '../AuthScene';
import { focusNextOnEnter } from '../fieldFocus';
import { GoogleButton } from './GoogleButton';
import type { LegalDoc } from '../../content/legal';
import { LegalSheet } from './LegalSheet';
import { Divider, LinkButton, PinnedAction, PrimaryPill, TermsLine } from './parts';

/** Sign in: Email then Password. Keyboard Next moves on and Go on the password signs her in. */
export function SignIn({
  onCreateAccount,
  onForgotPassword,
  onNeedsCode,
}: {
  onCreateAccount: () => void;
  onForgotPassword: (email: string) => void;
  onNeedsCode: (email: string) => void;
}) {
  const auth = useAuth();
  const [legal, setLegal] = useState<LegalDoc | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<AuthProblem | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const errors: { email?: string; password?: string } = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = 'Please enter your email address.';
    if (!password) errors.password = 'Please enter your password.';
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setBusy(true);
    setError(null);
    auth.clearNotice();
    try {
      await auth.signIn(email, password);
    } catch (err) {
      const problem = err as AuthProblem;
      // A wrong password belongs under the password field; everything else in the alert.
      if (problem.code === 'wrong_credentials') setFieldErrors({ password: problem.message });
      else setError(problem);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SheetPage
      title="Welcome back"
      subtitle="Pick up where you left off"
      footer={
        <p className="type-body text-center text-muted">
          New here? <LinkButton onClick={onCreateAccount}>Create an account</LinkButton>
        </p>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {auth.notice && <InlineAlert tone="info">{auth.notice}</InlineAlert>}
        {auth.offline && (
          <InlineAlert tone="info">You are offline. Connect to sign in.</InlineAlert>
        )}
        <TextField
          variant="filled"
          leading={<Mail strokeWidth={1.8} />}
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          onKeyDown={(e) => focusNextOnEnter(e, passwordRef)}
          value={email}
          onChange={setEmail}
          error={fieldErrors.email}
        />
        <div>
          <PasswordField
            variant="filled"
            leading={<Lock strokeWidth={1.8} />}
            inputRef={passwordRef}
            label="Password"
            autoComplete="current-password"
            enterKeyHint="go"
            value={password}
            onChange={setPassword}
            error={fieldErrors.password}
          />
          <div className="-mb-2 flex justify-end">
            <LinkButton onClick={() => onForgotPassword(email)}>Forgot password?</LinkButton>
          </div>
        </div>
        {error && (
          <InlineAlert tone="error">
            {error.message}
            {error.code === 'email_not_confirmed' && (
              <>
                {' '}
                <LinkButton onClick={() => onNeedsCode(email)}>Send a new code</LinkButton>
              </>
            )}
          </InlineAlert>
        )}
        <PinnedAction>
          <PrimaryPill busy={busy}>Sign in</PrimaryPill>
        </PinnedAction>
        <Divider />
        <GoogleButton />
        {/* Continuing with Google can create an account. */}
        <TermsLine
          onOpenTerms={() => setLegal('terms')}
          onOpenPrivacy={() => setLegal('privacy')}
        />
      </form>
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />
    </SheetPage>
  );
}
