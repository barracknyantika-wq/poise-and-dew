import { readAppConfig } from '@poise/shared';
import { Card } from '@poise/ui';
import { Mail } from 'lucide-react';
import { Screen, ScreenTitle } from './parts';

/** Me > Help and support. The contact comes from configuration (REPORTS_EMAIL), never hard-coded. */
export function Help({ onBack }: { onBack: () => void }) {
  const config = readAppConfig(import.meta.env);
  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="-ms-3 -mt-4 flex min-h-11 cursor-pointer items-center gap-1 px-3 text-[15px] font-semibold text-burgundy"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M15 6l-6 6 6 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Me
      </button>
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
