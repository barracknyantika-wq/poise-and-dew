import { InlineAlert, PageHeader, Segmented, Skeleton } from '@poise/ui';
import { useState, type ReactNode } from 'react';
import { initialLoungeTab } from '../app/devParams';
import { useLoungeAccess } from '../lounge/LoungeProvider';
import { CareConsent, CareLocked, LoungeComingSoon, LoungeLocked } from './lounge/Gates';
import { JoinLounge } from './lounge/JoinLounge';
import { CirclesHome, LoungeFeed, PostDetail } from './lounge/Circles';
import type { LoungeCircle } from '../lounge/api';
import { Screen } from './parts';

type LoungeTab = 'circles' | 'care';
type CirclesView =
  | { kind: 'home' }
  | { kind: 'feed'; circle: LoungeCircle }
  | { kind: 'post'; circle: LoungeCircle; postId: string };

/**
 * The Community Lounge tab. Gates, in order: the circles flag, a paid plan (can_use_circles),
 * then her nickname and the community rules. Inside, Care has its own gates: the care flag, a
 * Pro plan, then Care consent. The server enforces every one of these with RLS; this is only
 * what she sees.
 */
export function Lounge({
  onOpenMembership,
  onLater,
  headerAvatar = null,
  now = new Date(),
  topic = null,
}: {
  onOpenMembership: () => void;
  onLater: () => void;
  /** Her own avatar button (opens Me), rendered by AppShell so the Lounge never holds her name. */
  headerAvatar?: ReactNode;
  now?: Date;
  /** Tonight's topic, once the Lounge has topics (none yet, so the quiet line shows). */
  topic?: string | null;
}) {
  const { state, reload, api } = useLoungeAccess();
  const header = (
    <PageHeader
      title="Community Lounge"
      subtitle={topic ? "Tonight's conversation" : 'Together, privately'}
      actions={headerAvatar}
    />
  );
  const [tab, setTab] = useState<LoungeTab>(initialLoungeTab);
  const [view, setView] = useState<CirclesView>({ kind: 'home' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state.status === 'loading') {
    return (
      <Screen withHeader>
        {header}
        <div role="status" aria-label="Loading the Lounge" className="space-y-4">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-64 w-full" />
        </div>
      </Screen>
    );
  }
  if (state.status === 'error') {
    return (
      <Screen withHeader>
        {header}
        <InlineAlert tone="info" className="mt-4">
          {state.message}
        </InlineAlert>
      </Screen>
    );
  }

  const access = state.access;
  if (!access.circlesFlag) {
    return (
      <Screen withHeader>
        {header}
        <LoungeComingSoon />
      </Screen>
    );
  }
  if (!access.canUseCircles) {
    return (
      <Screen withHeader>
        {header}
        <LoungeLocked onUnlock={onOpenMembership} onLater={onLater} />
      </Screen>
    );
  }
  if (!access.nickname || !access.rulesAccepted) {
    return (
      <Screen withHeader>
        {header}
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
    <Screen withHeader>
      {header}
      <Segmented<LoungeTab>
        className="mt-2"
        size="lg"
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
          view.kind === 'feed' ? (
            <LoungeFeed
              circle={view.circle}
              now={now}
              onBack={() => setView({ kind: 'home' })}
              onOpenPost={(post) => setView({ kind: 'post', circle: view.circle, postId: post.id })}
            />
          ) : view.kind === 'post' ? (
            <PostDetail
              postId={view.postId}
              circleName={view.circle.name}
              now={now}
              onBack={() => setView({ kind: 'feed', circle: view.circle })}
            />
          ) : (
            <CirclesHome
              nickname={access.nickname}
              onOpen={(circle) => setView({ kind: 'feed', circle })}
            />
          )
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
