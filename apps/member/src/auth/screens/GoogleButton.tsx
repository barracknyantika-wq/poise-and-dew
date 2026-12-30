import { InlineAlert } from '@poise/ui';
import { m } from 'motion/react';
import { useState } from 'react';
import { AuthProblem } from '../api';
import { useAuth } from '../AuthProvider';

/**
 * Continue with Google. PENDING VERIFICATION: Google sign in on Android needs the Phase 2
 * signing key registered with Google. Until VITE_GOOGLE_SIGN_IN=enabled it makes no call and
 * shows a calm "coming soon" note.
 */
export function GoogleButton() {
  const auth = useAuth();
  const [note, setNote] = useState<string | null>(null);

  async function press() {
    if (auth.googleSignIn !== 'enabled') {
      setNote('Google sign in is coming soon. Please use your email for now.');
      return;
    }
    try {
      await auth.signInWithGoogle();
    } catch (err) {
      setNote((err as AuthProblem).message);
    }
  }

  return (
    <div className="space-y-3">
      <m.button
        type="button"
        onClick={press}
        whileTap={{ scale: 0.97 }}
        className="type-label flex h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-full border border-line/80 bg-white text-[15px] text-plum shadow-[0_6px_16px_-10px_rgba(59,34,48,0.35)] focus:outline-none focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_18%,transparent)]"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z"
          />
        </svg>
        Continue with Google
      </m.button>
      {note && <InlineAlert tone="info">{note}</InlineAlert>}
    </div>
  );
}
