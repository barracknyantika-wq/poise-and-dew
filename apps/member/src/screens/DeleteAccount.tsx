import { Button, CodeInput, InlineAlert, PasswordField, Segmented, TextField } from '@poise/ui';
import { useState, type FormEvent } from 'react';
import { AuthProblem } from '../auth/api';
import { useAuth } from '../auth/AuthProvider';
import { BackButton, Screen, ScreenTitle } from './parts';

/** Everything the server removes. Keep in step with delete_account and the web page. */
const WHAT_IS_REMOVED = [
  'Your profile and nickname',
  'Survey and health answers',
  'Routines, visits and reminders',
  'Care appointments and consents',
  'Lounge posts and replies',
  'Your subscription, cancelled first so you are not charged again',
];

type Method = 'password' | 'code';

/**
 * Me > Account > Delete my account. Two plain steps (type DELETE, then confirm it's her with
 * a password or an emailed code), a clear Cancel, and nothing pre-ticked or hidden.
 */
export function DeleteAccount({ onCancel }: { onCancel: () => void }) {
  const auth = useAuth();
  const [typed, setTyped] = useState('');
  const [method, setMethod] = useState<Method>('password');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const typedOk = typed.trim() === 'DELETE';
  const canDelete = typedOk && confirmed && !busy && !auth.offline;

  async function attempt(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      const problem = err as AuthProblem;
      if (problem.code === 'stale_sign_in') {
        setConfirmed(false);
        setPassword('');
        setCode('');
      }
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  function confirmIdentity(e: FormEvent) {
    e.preventDefault();
    void attempt(async () => {
      if (method === 'password') await auth.confirmWithPassword(password);
      else await auth.confirmWithCode(code);
      setConfirmed(true);
    });
  }

  return (
    <Screen>
      <BackButton label="Account" onClick={onCancel} />
      <ScreenTitle>Delete your account</ScreenTitle>
      <p className="type-body mt-2 text-plum">
        This removes everything below for good. It can't be undone.
      </p>
      <ul className="type-body mt-4 list-disc space-y-1 ps-5 text-plum">
        {WHAT_IS_REMOVED.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p className="type-meta mt-3 text-muted">
        Payment records are kept by Paystack, our payment provider.
      </p>

      <div className="mt-6 space-y-4">
        {auth.offline && (
          <InlineAlert tone="info">Connect to the internet to delete your account.</InlineAlert>
        )}

        <TextField
          label="Type DELETE to confirm"
          value={typed}
          onChange={setTyped}
          autoCapitalize="characters"
          autoComplete="off"
        />

        {typedOk && !confirmed && (
          <form onSubmit={confirmIdentity} className="space-y-4">
            <p className="type-label text-plum">Confirm it's you</p>
            <Segmented
              label="How to confirm"
              value={method}
              onChange={(next) => {
                setMethod(next);
                setError(null);
              }}
              options={[
                { value: 'password', label: 'Password' },
                { value: 'code', label: 'Email code' },
              ]}
            />
            {method === 'password' ? (
              <PasswordField
                label="Your password"
                autoComplete="current-password"
                value={password}
                onChange={setPassword}
              />
            ) : codeSent ? (
              <CodeInput label="Code from your email" value={code} onChange={setCode} />
            ) : (
              <Button
                type="button"
                variant="secondary"
                block
                className="min-h-12"
                disabled={busy}
                onClick={() =>
                  void attempt(async () => {
                    await auth.sendConfirmCode();
                    setCodeSent(true);
                  })
                }
              >
                Email me a code
              </Button>
            )}
            {(method === 'password' || codeSent) && (
              <Button
                type="submit"
                variant="secondary"
                block
                className="min-h-12"
                disabled={busy || (method === 'password' ? !password : code.length < 6)}
              >
                Confirm
              </Button>
            )}
          </form>
        )}

        {confirmed && <InlineAlert tone="success">Thank you, that's confirmed.</InlineAlert>}
        {error && <InlineAlert tone="error">{error}</InlineAlert>}

        <div className="grid grid-cols-2 gap-3 pt-2">
          <Button variant="secondary" className="min-h-14" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            className="min-h-14"
            disabled={!canDelete}
            onClick={() => void attempt(() => auth.deleteAccount())}
          >
            {busy && confirmed ? 'Deleting…' : 'Delete my account'}
          </Button>
        </div>
      </div>
    </Screen>
  );
}
