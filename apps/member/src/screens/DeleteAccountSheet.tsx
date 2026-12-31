import { Button, InlineAlert, PasswordField, Sheet } from '@poise/ui';
import { useState, type FormEvent } from 'react';
import { useHideNav } from '../app/NavChrome';
import { AuthProblem } from '../auth/api';
import { useAuth } from '../auth/AuthProvider';

/** What happens, in order. Keep in step with the delete-account function and the web page. */
const WHAT_HAPPENS = [
  'Your plan is cancelled first, so you are not charged again.',
  'Your profile, answers, routines, visits and reminders are deleted.',
  'This cannot be undone.',
];

/**
 * Account and privacy > Delete my account (task 1.10). She confirms with her password (a fresh
 * sign in), then the delete-account function runs. She is signed out only if it succeeds; on
 * any failure the sheet explains and she stays signed in.
 */
export function DeleteAccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const auth = useAuth();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useHideNav(open);

  function close() {
    if (busy) return;
    setPassword('');
    setError(null);
    onClose();
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    void (async () => {
      try {
        await auth.confirmWithPassword(password);
        await auth.deleteAccount();
        // Success signs her out; AuthProvider takes her to Welcome with the notice.
      } catch (err) {
        setError(
          err instanceof AuthProblem
            ? err.message
            : 'Nothing was deleted. Please try again in a few minutes.',
        );
        setPassword('');
        setBusy(false);
      }
    })();
  }

  return (
    <Sheet open={open} onClose={close} title="Delete your account?">
      <ul className="type-body list-disc space-y-1.5 ps-5 text-plum">
        {WHAT_HAPPENS.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="type-meta mt-2 text-muted">
        Payment records are kept by Paystack, our payment provider.
      </p>
      <form onSubmit={submit} className="mt-5 space-y-3">
        <PasswordField
          label="Your password"
          value={password}
          autoComplete="current-password"
          onChange={(next) => {
            setPassword(next);
            setError(null);
          }}
        />
        <p className="type-meta ps-1 text-muted">
          You need to have signed in within the last 10 minutes.
        </p>
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        <Button
          type="submit"
          className="min-h-12 w-full bg-danger"
          disabled={!password || busy || auth.offline}
        >
          {busy ? 'Deleting...' : 'Delete my account'}
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="min-h-12 w-full"
          disabled={busy}
          onClick={close}
        >
          Keep my account
        </Button>
      </form>
    </Sheet>
  );
}
