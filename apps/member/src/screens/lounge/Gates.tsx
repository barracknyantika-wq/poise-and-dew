import { Button, CLIENT_ICONS, NavIcon } from '@poise/ui';
import { Bell, Check, EyeOff, FileText, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AgreeBox, Benefit, CommunityBadge } from './parts';

/** Circles flag off: the Lounge is not open yet. */
export function LoungeComingSoon() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <span className="flex h-24 w-24 items-center justify-center rounded-[28px] border border-line bg-surface text-burgundy shadow-card">
        <NavIcon src={CLIENT_ICONS.community} size={56} />
      </span>
      <h2 className="type-title mt-6 text-burgundy">Community Lounge is coming soon</h2>
      <p className="type-body mt-2 max-w-xs text-muted">
        A kind place to talk with women who share your skin, hair and nails.
      </p>
    </div>
  );
}

/** Essential plan: the Lounge is for Members. */
export function LoungeLocked({ onUnlock, onLater }: { onUnlock: () => void; onLater: () => void }) {
  return (
    <section className="rounded-[28px] border border-line bg-surface px-[22px] pt-[26px] pb-[22px] text-center shadow-[0_24px_60px_rgba(59,34,48,0.18)]">
      <CommunityBadge />
      <h2 className="type-title mt-4 text-[30px] leading-[1.05] text-burgundy">
        Community Lounge is for Members
      </h2>
      <p className="mt-2 text-[14px] text-muted">
        Talk with women who share your skin, hair and nails. Swap what works.
      </p>
      <ul className="mt-[18px] space-y-3 text-start">
        <Benefit icon={<Check className="h-4 w-4" strokeWidth={2.4} />}>
          Circles matched to your profile
        </Benefit>
        <Benefit icon={<Check className="h-4 w-4" strokeWidth={2.4} />}>
          Ask for help and share what worked
        </Benefit>
        <Benefit icon={<Check className="h-4 w-4" strokeWidth={2.4} />}>
          Post under a nickname, never your name
        </Benefit>
      </ul>
      <Button block className="mt-5 min-h-[52px]" onClick={onUnlock}>
        Unlock with Member
      </Button>
      <p className="mt-2.5 text-[12.5px] text-muted">
        KSh [PRICE] a month. Pay with M-Pesa or card.
      </p>
      <Button variant="ghost" block className="mt-1 min-h-11" onClick={onLater}>
        Maybe later
      </Button>
    </section>
  );
}

/** Member plan: Care is part of Pro. */
export function CareLocked({ onUpgrade }: { onUpgrade: () => void }) {
  return (
    <section className="rounded-[28px] border border-line bg-surface px-[22px] pt-[26px] pb-[22px] text-center shadow-[0_24px_60px_rgba(59,34,48,0.18)]">
      <span
        aria-hidden="true"
        className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-pale-rose text-burgundy shadow-[0_0_0_8px_var(--color-blush)]"
      >
        <Lock className="h-7 w-7" strokeWidth={1.8} />
      </span>
      <h2 className="type-title mt-4 text-[30px] leading-[1.05] text-burgundy">
        Care is part of Pro
      </h2>
      <p className="mt-2 text-[14px] text-muted">
        One private place for your skin and hair appointments, away from the Lounge.
      </p>
      <ul className="mt-[18px] space-y-3 text-start">
        <Benefit icon={<Bell className="h-4 w-4" strokeWidth={2.2} />}>
          Hospital and clinic visits with reminders
        </Benefit>
        <Benefit icon={<FileText className="h-4 w-4" strokeWidth={2.2} />}>
          Prescription notes kept with each visit
        </Benefit>
        <Benefit icon={<Lock className="h-4 w-4" strokeWidth={2.2} />}>
          Only you can see it, always
        </Benefit>
      </ul>
      <Button block className="mt-5 min-h-[52px]" onClick={onUpgrade}>
        Upgrade to Pro
      </Button>
      <p className="mt-2.5 text-[12.5px] text-muted">KSh [PRICE]. Pay with M-Pesa or card.</p>
    </section>
  );
}

const CARE_POINTS = [
  {
    icon: <Lock className="h-[18px] w-[18px]" strokeWidth={2} />,
    title: 'Only you can see it',
    detail: 'Not other members, and not in the Lounge.',
  },
  {
    icon: <EyeOff className="h-[18px] w-[18px]" strokeWidth={2} />,
    title: 'Never used for ads',
    detail: 'Not shared, sold or sent to analytics.',
  },
  {
    icon: <Trash2 className="h-[18px] w-[18px]" strokeWidth={2} />,
    title: 'Delete any time',
    detail: 'Turn Care off or delete your account and it is gone.',
  },
];

/** Pro, before first use: explicit, unticked Care consent. */
export function CareConsent({
  onAgree,
  onNotNow,
  busy,
  error,
}: {
  onAgree: () => void;
  onNotNow: () => void;
  busy: boolean;
  error: string | null;
}) {
  const [agreed, setAgreed] = useState(false);
  return (
    <section>
      <div className="mt-2 text-center">
        <span
          aria-hidden="true"
          className="inline-flex h-[84px] w-[84px] items-center justify-center rounded-full bg-surface text-burgundy shadow-[0_0_0_10px_var(--color-pale-rose),0_12px_30px_rgba(124,58,78,0.18)]"
        >
          <ShieldCheck className="h-9 w-9" strokeWidth={1.8} />
        </span>
      </div>
      <h2 className="type-title mt-6 text-center text-[34px] leading-[1.05] text-balance text-burgundy">
        Your health details stay yours
      </h2>
      <p className="mt-2 px-1.5 text-center text-[14px] text-muted">
        Care keeps your clinic and hospital visits in one place. Here is how we look after them.
      </p>
      <ul className="mt-[22px] space-y-4">
        {CARE_POINTS.map((point) => (
          <li key={point.title} className="flex items-start gap-3.5">
            <span
              aria-hidden="true"
              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[13px] bg-pale-rose text-burgundy"
            >
              {point.icon}
            </span>
            <div>
              <p className="text-[14.5px] font-semibold text-plum">{point.title}</p>
              <p className="mt-0.5 text-[13px] text-muted">{point.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-5">
        <AgreeBox checked={agreed} onChange={setAgreed}>
          I agree that Poise and Dew stores the appointment details I enter, as described in the{' '}
          <b className="text-burgundy">Care privacy notice</b>.
        </AgreeBox>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[13.5px] text-burgundy">
          {error}
        </p>
      )}
      <Button block className="mt-5 min-h-[52px]" disabled={!agreed || busy} onClick={onAgree}>
        {busy ? 'Turning on…' : 'Turn on Care'}
      </Button>
      <Button variant="ghost" block className="mt-1 min-h-11 text-muted" onClick={onNotNow}>
        Not now
      </Button>
    </section>
  );
}
