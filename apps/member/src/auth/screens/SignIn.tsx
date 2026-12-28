import { Button, InlineAlert, PasswordField, TextField } from '@poise/ui';
import { useState, type FormEvent } from 'react';
import { AuthProblem } from '../api';
import { useAuth } from '../AuthProvider';
import { SheetPage, StaggerForm } from '../AuthScene';
import { GoogleButton } from './GoogleButton';
import { Divider, LinkButton } from './parts';

export function SignIn({
  onCreateAccount,
  onForgotPassword,
  onNeedsCode,
  onOpenPrivacy,
  onOpenTerms,
  onBack,
}: {
  onBack: () => void;
  onCreateAccount: () => void;
  onForgotPassword: (email: string) => void;
  onNeedsCode: (email: string) => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}) {
  const auth = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<AuthProblem | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);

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
      setError(err as AuthProblem);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SheetPage
      onBack={onBack}
      title="Sign in"
      onOpenPrivacy={onOpenPrivacy}
      onOpenTerms={onOpenTerms}
      footer={
        <p className="type-body text-center text-muted">
          New here? <LinkButton onClick={onCreateAccount}>Create an account</LinkButton>
        </p>
      }
    >
      <StaggerForm onSubmit={submit}>
        {auth.notice && <InlineAlert tone="info">{auth.notice}</InlineAlert>}
        {auth.offline && (
          <InlineAlert tone="info">You are offline. Connect to sign in.</InlineAlert>
        )}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={setEmail}
          error={fieldErrors.email}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          error={fieldErrors.password}
        />
        <div className="-mt-1 flex justify-end">
          <LinkButton onClick={() => onForgotPassword(email)}>Forgot password?</LinkButton>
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
        <Button type="submit" block className="min-h-14" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </Button>
        <Divider />
        <GoogleButton />
      </StaggerForm>
    </SheetPage>
  );
}
