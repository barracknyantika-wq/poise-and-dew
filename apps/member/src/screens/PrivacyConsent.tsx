import { InlineAlert, ListGroup, ListRow, Switch } from '@poise/ui';
import { BarChart3, HeartPulse } from 'lucide-react';
import { useState } from 'react';
import { AuthProblem } from '../auth/api';
import { useAuth } from '../auth/AuthProvider';
import { AnalyticsExplainer } from '../auth/screens/Consent';
import { Screen, ScreenTitle, BackButton } from './parts';

/** Me > Privacy and consent: her analytics choice (saved to consents) and how health answers work. */
export function PrivacyConsent({ onBack }: { onBack: () => void }) {
  const auth = useAuth();
  const [error, setError] = useState<string | null>(null);
  const allowed = auth.analyticsChoice === true;

  async function change(next: boolean) {
    setError(null);
    try {
      await auth.chooseAnalytics(next);
    } catch (err) {
      setError((err as AuthProblem).message);
    }
  }

  return (
    <Screen>
      <BackButton label="Me" onClick={onBack} />
      <ScreenTitle>Privacy and consent</ScreenTitle>
      <p className="type-body mt-2 text-muted">You decide what Poise and Dew may use.</p>

      <div className="mt-6 space-y-6">
        <ListGroup title="Usage analytics">
          <ListRow
            icon={<BarChart3 className="h-[17px] w-[17px]" strokeWidth={1.8} />}
            label="Share anonymous usage"
            detail={allowed ? 'On, thank you' : 'Off'}
            trailing={
              <Switch
                checked={allowed}
                onChange={(next) => void change(next)}
                label="Share anonymous usage"
              />
            }
          />
        </ListGroup>
        <div className="px-1">
          <AnalyticsExplainer />
        </div>
        {error && <InlineAlert tone="error">{error}</InlineAlert>}
        <ListGroup title="Health answers">
          <ListRow
            icon={<HeartPulse className="h-[17px] w-[17px]" strokeWidth={1.8} />}
            label="Optional and private"
            detail="Stored only with your consent, seen only by you, never shared."
          />
        </ListGroup>
      </div>
    </Screen>
  );
}
