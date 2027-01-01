import { MIN_PASSWORD_LENGTH, passwordStrength } from '@poise/shared';
import { InlineAlert, PasswordField, TextField } from '@poise/ui';
import { Lock, Mail, User } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { AuthProblem } from '../api';
import { useAuth } from '../AuthProvider';
import { SheetPage } from '../AuthScene';
import { focusNextOnEnter } from '../fieldFocus';
import { useSheetKeyboardOpen } from '../sheetKeyboard';
import { GoogleButton } from './GoogleButton';
import type { LegalDoc } from '../../content/legal';
import { LegalSheet } from './LegalSheet';
import { Divider, LinkButton, PinnedAction, PrimaryPill, StrengthBar, TermsLine } from './parts';

/**
 * Sign up: Email, Password, First name, in that order. Keyboard Next walks the fields and Done
 * on First name submits. The button stays pinned above the keyboard while she types.
 */
export function SignUp({
  onSignIn,
  onCodeSent,
}: {
  onSignIn: () => void;
  onCodeSent: (email: string) => void;
}) {
  const auth = useAuth();
  const [legal, setLegal] = useState<LegalDoc | null>(null);
  // While typing, the guide line steps aside (the bar stays) so all three fields fit above the button.
  const keyboardOpen = useSheetKeyboardOpen();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<{ name?: string; email?: string; password?: string }>({});
  const [error, setError] = useState<AuthProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Please enter your email address.';
    if (password.length < MIN_PASSWORD_LENGTH) next.password = 'Please use at least 8 characters.';
    if (!name.trim()) next.name = 'Please tell us your first name.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setError(null);
    try {
      const { needsCode } = await auth.signUp(name, email, password);
      if (needsCode) onCodeSent(email.trim());
    } catch (err) {
      const problem = err as AuthProblem;
      if (problem.code === 'weak_password') setErrors({ password: problem.message });
      else setError(problem);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SheetPage
      title="Create your account"
      subtitle="Two minutes to your first routine"
      footer={
        <p className="type-body text-center text-muted">
          Already have an account? <LinkButton onClick={onSignIn}>Sign in</LinkButton>
        </p>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {auth.offline && (
          <InlineAlert tone="info">You are offline. Connect to create your account.</InlineAlert>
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
          error={errors.email}
        />
        <PasswordField
          variant="filled"
          leading={<Lock strokeWidth={1.8} />}
          inputRef={passwordRef}
          label="Password"
          autoComplete="new-password"
          enterKeyHint="next"
          onKeyDown={(e) => focusNextOnEnter(e, nameRef)}
          value={password}
          onChange={setPassword}
          error={errors.password}
          addon={<StrengthBar score={passwordStrength(password)} />}
          hint={keyboardOpen ? undefined : 'At least 8 characters'}
        />
        <TextField
          variant="filled"
          leading={<User strokeWidth={1.8} />}
          inputRef={nameRef}
          label="First name"
          autoComplete="given-name"
          autoCapitalize="words"
          enterKeyHint="done"
          value={name}
          onChange={setName}
          error={errors.name}
        />
        {error && <InlineAlert tone="error">{error.message}</InlineAlert>}
        <PinnedAction>
          <PrimaryPill busy={busy}>Create account</PrimaryPill>
        </PinnedAction>
        <TermsLine
          onOpenTerms={() => setLegal('terms')}
          onOpenPrivacy={() => setLegal('privacy')}
        />
        <Divider />
        <GoogleButton />
      </form>
      <LegalSheet doc={legal} onClose={() => setLegal(null)} />
    </SheetPage>
  );
}
