import { readAppConfig } from '@poise/shared';
import { Button, InlineAlert } from '@poise/ui';
import { useState } from 'react';
import { AuthProblem } from '../api';
import { useAuth } from '../AuthProvider';
import { AuthLayout } from './AuthLayout';
import { LinkButton } from './parts';

/** What analytics would collect, in plain words. Shared with Me > Account and privacy. */
export function AnalyticsExplainer() {
  return (
    <ul className="type-body list-disc space-y-1.5 ps-5 text-plum">
      <li>Which screens you open and when you complete a routine step.</li>
      <li>Never your name, your email, your survey or health answers, or anything you write.</li>
      <li>You can change your mind any time in Me, Account and privacy.</li>
    </ul>
  );
}

/** First sign in only: an equal choice, nothing preselected. */
export function AnalyticsConsent({ onDone }: { onDone?: () => void }) {
  const auth = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function choose(granted: boolean) {
    setBusy(true);
    setError(null);
    try {
      await auth.chooseAnalytics(granted);
      onDone?.();
    } catch (err) {
      setError((err as AuthProblem).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Your privacy"
      title="Help us make Poise and Dew better?"
      subtitle="With your permission we learn, anonymously, which parts of the app are used."
    >
      <div className="space-y-5">
        <AnalyticsExplainer />
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            className="min-h-14"
            disabled={busy}
            onClick={() => void choose(false)}
          >
            Not now
          </Button>
          <Button className="min-h-14" disabled={busy} onClick={() => void choose(true)}>
            Allow
          </Button>
        </div>
      </div>
    </AuthLayout>
  );
}

/** Placeholder until the policies are written (task 5.4). */
export function LegalPlaceholder({
  kind,
  onBack,
}: {
  kind: 'privacy' | 'terms';
  onBack: () => void;
}) {
  const config = readAppConfig(import.meta.env);
  return (
    <AuthLayout
      eyebrow={kind === 'privacy' ? 'Privacy' : 'Terms'}
      title={kind === 'privacy' ? 'Privacy policy' : 'Terms of use'}
      subtitle="The full text is being prepared and will be here before launch."
      footer={
        <div className="text-center">
          <LinkButton onClick={onBack}>Go back</LinkButton>
        </div>
      }
    >
      <div className="type-body space-y-3 text-plum">
        {kind === 'privacy' ? (
          <p>
            Your health answers are optional and stored only with your consent. We never sell your
            data or show your answers to other members.
          </p>
        ) : (
          <p>
            Be kind in the Community Lounge. Content that breaks the community rules can be removed.
          </p>
        )}
        <p className="text-muted">
          Questions or takedown requests:{' '}
          <span className="font-semibold text-plum">{config.reportsEmail}</span>
          {config.reportsEmailIsPlaceholder && ' (address to be confirmed)'}
        </p>
      </div>
    </AuthLayout>
  );
}

/** Dev only: the app cannot reach Supabase because a public variable is missing. */
export function NotConfigured({ variable }: { variable: string }) {
  return (
    <AuthLayout
      eyebrow="Set up needed"
      title="The app is not connected yet"
      subtitle={`Please set ${variable} in apps/member/.env.local.`}
    >
      <p className="type-body text-muted">
        See docs/SUPABASE_SETUP.md for every setting. No values are shown here.
      </p>
    </AuthLayout>
  );
}
