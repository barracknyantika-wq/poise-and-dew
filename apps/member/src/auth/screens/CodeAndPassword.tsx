import { Button, CodeInput, InlineAlert, PasswordField, TextField } from '@poise/ui';
import { useEffect, useState, type FormEvent } from 'react';
import { AuthProblem, type CodeKind } from '../api';
import { useAuth } from '../AuthProvider';
import { AuthLayout, LinkButton } from './AuthLayout';

export const RESEND_SECONDS = 60;

/** "Check your email": the 6 digit code for sign up or password reset. */
export function VerifyCode({
  email,
  kind,
  onBack,
}: {
  email: string;
  kind: CodeKind;
  onBack: () => void;
}) {
  const auth = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (code.length !== 6) {
      setError('Please enter all 6 digits.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await auth.verifyCode(email, code, kind);
    } catch (err) {
      setError((err as AuthProblem).message);
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError(null);
    try {
      await auth.resendCode(email, kind);
      setInfo('A new code is on its way.');
      setWait(RESEND_SECONDS);
    } catch (err) {
      setError((err as AuthProblem).message);
    }
  }

  return (
    <AuthLayout
      eyebrow={kind === 'signup' ? 'One last step' : 'Reset your password'}
      title="Check your email"
      subtitle={
        <>
          We sent a 6 digit code to <span className="font-semibold text-plum">{email}</span>.
        </>
      }
      footer={
        <p className="type-body text-center text-muted">
          Wrong address? <LinkButton onClick={onBack}>Go back</LinkButton>
        </p>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-5">
        <CodeInput
          label="Your 6 digit code"
          value={code}
          onChange={setCode}
          error={error}
          autoFocus
        />
        {info && !error && <InlineAlert tone="success">{info}</InlineAlert>}
        <Button type="submit" block className="min-h-14" disabled={busy}>
          {busy ? 'Checking…' : kind === 'signup' ? 'Confirm my email' : 'Continue'}
        </Button>
        <div className="text-center">
          {wait > 0 ? (
            <p className="type-meta text-muted" aria-live="polite">
              You can ask for a new code in {wait} s
            </p>
          ) : (
            <LinkButton onClick={() => void resend()}>Send a new code</LinkButton>
          )}
        </div>
      </form>
    </AuthLayout>
  );
}

/** Ask for a password reset code. */
export function ForgotPassword({
  initialEmail,
  onCodeSent,
  onBack,
}: {
  initialEmail: string;
  onCodeSent: (email: string) => void;
  onBack: () => void;
}) {
  const auth = useAuth();
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter your email address.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await auth.requestPasswordReset(email);
      onCodeSent(email.trim());
    } catch (err) {
      setError((err as AuthProblem).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="It happens"
      title="Forgot your password?"
      subtitle="Enter your email and we will send you a code to choose a new one."
      footer={
        <p className="type-body text-center text-muted">
          Remembered it? <LinkButton onClick={onBack}>Sign in</LinkButton>
        </p>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={setEmail}
          error={error}
        />
        <Button type="submit" block className="min-h-14" disabled={busy}>
          {busy ? 'Sending…' : 'Send me a code'}
        </Button>
      </form>
    </AuthLayout>
  );
}

/** Shown after a recovery code: she sets a new password before entering the app. */
export function NewPassword() {
  const auth = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError('Please use at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await auth.finishPasswordReset(password);
    } catch (err) {
      setError((err as AuthProblem).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Almost there"
      title="Choose a new password"
      subtitle="At least 8 characters."
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <PasswordField
          label="New password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
        />
        <PasswordField
          label="Type it again"
          autoComplete="new-password"
          value={confirm}
          onChange={setConfirm}
        />
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        <Button type="submit" block className="min-h-14" disabled={busy}>
          {busy ? 'Saving…' : 'Save and continue'}
        </Button>
      </form>
    </AuthLayout>
  );
}
