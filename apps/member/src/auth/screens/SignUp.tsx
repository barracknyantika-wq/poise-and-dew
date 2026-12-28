import { Button, InlineAlert, PasswordField, TextField } from '@poise/ui';
import { useState, type FormEvent } from 'react';
import { AuthProblem } from '../api';
import { useAuth } from '../AuthProvider';
import { AuthLayout, LinkButton } from './AuthLayout';
import { GoogleButton } from './GoogleButton';
import { Divider } from './SignIn';

export function SignUp({
  onSignIn,
  onCodeSent,
  onOpenPrivacy,
  onOpenTerms,
}: {
  onSignIn: () => void;
  onCodeSent: (email: string) => void;
  onOpenPrivacy: () => void;
  onOpenTerms: () => void;
}) {
  const auth = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [error, setError] = useState<AuthProblem | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!name.trim()) next.name = 'Please tell us your first name.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Please enter your email address.';
    if (password.length < 8) next.password = 'Please use at least 8 characters.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setError(null);
    try {
      const { needsCode } = await auth.signUp(name, email, password);
      if (needsCode) onCodeSent(email.trim());
    } catch (err) {
      setError(err as AuthProblem);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Begin your ritual"
      title="Create your account"
      subtitle="A calm space for your routines, visits and reminders."
      onOpenPrivacy={onOpenPrivacy}
      onOpenTerms={onOpenTerms}
      footer={
        <p className="type-body text-center text-muted">
          Already a member? <LinkButton onClick={onSignIn}>Sign in</LinkButton>
        </p>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {auth.offline && (
          <InlineAlert tone="info">You are offline. Connect to create your account.</InlineAlert>
        )}
        <TextField
          label="First name"
          autoComplete="given-name"
          value={name}
          onChange={setName}
          error={errors.name}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={setEmail}
          error={errors.email}
        />
        <PasswordField
          label="Password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={errors.password}
          hint="At least 8 characters."
        />
        {error && <InlineAlert tone="error">{error.message}</InlineAlert>}
        <p className="type-meta text-muted">
          By creating an account you agree to our{' '}
          <button
            type="button"
            onClick={onOpenTerms}
            className="cursor-pointer text-burgundy underline"
          >
            Terms
          </button>{' '}
          and{' '}
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="cursor-pointer text-burgundy underline"
          >
            Privacy policy
          </button>
          .
        </p>
        <Button type="submit" block className="min-h-14" disabled={busy}>
          {busy ? 'Creating your account…' : 'Create account'}
        </Button>
        <Divider />
        <GoogleButton />
      </form>
    </AuthLayout>
  );
}
