import { readAppConfig } from '@poise/shared';
import { Card } from '@poise/ui';
import { Mail } from 'lucide-react';
import { Screen, ScreenTitle, BackButton } from './parts';

/** Me > Help and support. The contact comes from configuration (REPORTS_EMAIL), never hard-coded. */
export function Help({ onBack }: { onBack: () => void }) {
  const config = readAppConfig(import.meta.env);
  return (
    <Screen>
      <BackButton label="Me" onClick={onBack} />
      <ScreenTitle>Help and support</ScreenTitle>
      <p className="type-body mt-2 text-muted">We read every message.</p>
      <Card className="mt-6 flex items-start gap-3 p-5">
        <Mail
          className="mt-0.5 h-5 w-5 shrink-0 text-burgundy"
          strokeWidth={1.8}
          aria-hidden="true"
        />
        <div>
          <p className="type-label text-plum">Reports and takedown requests</p>
          <p className="type-body mt-1 break-all text-burgundy">{config.reportsEmail}</p>
          {config.reportsEmailIsPlaceholder && (
            <p className="type-meta mt-1 text-muted">
              This address is a placeholder until it is confirmed.
            </p>
          )}
        </div>
      </Card>
    </Screen>
  );
}
