import { InlineAlert, Segmented, Skeleton } from '@poise/ui';
import { useState } from 'react';
import { initialLoungeTab } from '../app/devParams';
import { useLoungeAccess } from '../lounge/LoungeProvider';
import { CareConsent, CareLocked, LoungeComingSoon, LoungeLocked } from './lounge/Gates';
import { JoinLounge } from './lounge/JoinLounge';
import { Eyebrow, Screen, ScreenTitle } from './parts';

type LoungeTab = 'circles' | 'care';

/**
 * The Community Lounge tab. Gates, in order: the circles flag, a paid plan (can_use_circles),
 * then her nickname and the community rules. Inside, Care has its own gates: the care flag, a
 * Pro plan, then Care consent. The server enforces every one of these with RLS; this is only
 * what she sees.
 */
export function Lounge({
  onOpenMembership,
  onLater,
}: {
  onOpenMembership: () => void;
  onLater: () => void;
}) {
  const { state, reload, api } = useLoungeAccess();
  const [tab, setTab] = useState<LoungeTab>(initialLoungeTab);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state.status === 'loading') {
    return (
      <Screen>
        <div role="status" aria-label="Loading the Lounge" className="space-y-4">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-64 w-full" />
        </div>
      </Screen>
    );
  }
  if (state.status === 'error') {
    return (
      <Screen>
        <ScreenTitle>Community Lounge</ScreenTitle>
        <InlineAlert tone="info" className="mt-6">
          {state.message}
        </InlineAlert>
      </Screen>
    );
  }

  const access = state.access;
  if (!access.circlesFlag) {
    return (
      <Screen>
        <LoungeComingSoon />
      </Screen>
    );
  }
  if (!access.canUseCircles) {
    return (
      <Screen>
        <Eyebrow>Members</Eyebrow>
        <p className="type-title mb-6 text-burgundy">Community Lounge</p>
        <LoungeLocked onUnlock={onOpenMembership} onLater={onLater} />
      </Screen>
    );
  }
  if (!access.nickname || !access.rulesAccepted) {
    return (
      <Screen>
        <JoinLounge
          onJoin={async (nickname) => {
            await api.joinLounge(nickname);
            await reload();
          }}
        />
      </Screen>
    );
  }

  const careLocked = !access.careFlag || access.plan !== 'pro';

  async function agreeToCare() {
    setBusy(true);
    setError(null);
    try {
      await api.grantCareConsent();
      await reload();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Eyebrow>Members</Eyebrow>
      <ScreenTitle>Community Lounge</ScreenTitle>
      <Segmented<LoungeTab>
        className="mt-4"
        label="Lounge section"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'circles', label: 'Circles' },
          { value: 'care', label: careLocked ? 'Care · Pro' : 'Care' },
        ]}
      />
      <div className="mt-6">
        {tab === 'circles' ? (
          <Placeholder
            title="Your circles are on their way"
            body={`You're in as ${access.nickname}. Circles open in the next update.`}
          />
        ) : !access.careFlag ? (
          <Placeholder
            title="Care is coming soon"
            body="One private place for your appointments."
          />
        ) : access.plan !== 'pro' ? (
          <CareLocked onUpgrade={onOpenMembership} />
        ) : !access.careConsent ? (
          <CareConsent
            busy={busy}
            error={error}
            onAgree={() => void agreeToCare()}
            onNotNow={() => setTab('circles')}
          />
        ) : (
          <Placeholder
            title="Your Care appointments will live here"
            body="Only you can see them. Adding appointments comes in the next update."
          />
        )}
      </div>
    </Screen>
  );
}

function Placeholder({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-[22px] border border-line bg-surface p-6 text-center">
      <h2 className="type-headline text-burgundy">{title}</h2>
      <p className="mt-1.5 text-[14px] text-muted">{body}</p>
    </div>
  );
}
