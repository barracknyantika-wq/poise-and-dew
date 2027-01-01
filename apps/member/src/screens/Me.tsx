import {
  NAV_CLEARANCE,
  Card,
  Chip,
  CountUp,
  DROP_PATH,
  DewdropMark,
  IconBadge,
  ListGroup,
  ListRow,
  PageHeader,
  Stagger,
  StaggerItem,
  useReducedMotionSafe,
} from '@poise/ui';
import {
  Bell,
  CalendarHeart,
  Crown,
  Droplets,
  FileText,
  Gem,
  Languages,
  Leaf,
  LifeBuoy,
  Lock,
  LogOut,
  ShieldCheck,
  Sparkles,
  Waves,
} from 'lucide-react';
import { m } from 'motion/react';
import type { ReactNode } from 'react';
import { useLoad } from '../account/AccountProvider';
import { ProfilePhoto } from './me/ProfilePhoto';
import { loadPlans, loadSubscription, periodProgress } from '../account/api';
import { currentPlan, type Plan, type PlanKey, type Subscription } from '../account/api';
import { SAMPLE_ME, SAMPLE_MEMBER } from '../sample/data';
import type { MeStats } from '../sample/planner';

const PROFILE_ICONS: Record<string, ReactNode> = {
  skin: <Droplets className="h-[17px] w-[17px]" strokeWidth={1.8} />,
  hair: <Waves className="h-[17px] w-[17px]" strokeWidth={1.8} />,
  nails: <Gem className="h-[17px] w-[17px]" strokeWidth={1.8} />,
  goals: <Sparkles className="h-[17px] w-[17px]" strokeWidth={1.8} />,
};

const ICON = 'h-[17px] w-[17px]';
const PLAN_NAMES: Record<PlanKey, string> = {
  essential: 'Essential',
  member: 'Member',
  pro: 'Pro',
};

const formatDay = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Africa/Nairobi',
  }).format(new Date(iso));

export interface MeProps {
  onOpenMembership: () => void;
  onEditAnswers: () => void;
  onOpenAccount?: () => void;
  onOpenReminders?: () => void;
  onOpenHelp?: () => void;
  onOpenTerms?: () => void;
  onOpenPrivacyPolicy?: () => void;
  onLogOut?: () => void;
  /** Her first name (survey or profile), falling back to the sample member. */
  name?: string | null;
  email?: string | null;
  now?: Date;
  stats?: MeStats;
  /** Her beauty profile chips (from her survey answers). */
  profile?: ReadonlyArray<{ group: string; label: string; chips: readonly string[] }>;
}

export function Me({
  onOpenMembership,
  onEditAnswers,
  onOpenAccount,
  onOpenReminders,
  onOpenHelp,
  onOpenTerms,
  onOpenPrivacyPolicy,
  onLogOut,
  name,
  email,
  now = new Date(),
  stats = {
    streak: SAMPLE_ME.stats.streak,
    visitsKept: SAMPLE_ME.stats.visitsThisMonth,
    stepsDone: SAMPLE_ME.stats.routinesThisMonth,
  },
  profile = SAMPLE_ME.profile,
}: MeProps) {
  const subscription = useLoad(loadSubscription);
  const plans = useLoad(loadPlans);
  const sub = subscription.status === 'ready' ? subscription.value : null;
  const planKey = currentPlan(sub, now);
  const planName =
    (plans.status === 'ready' && plans.value.find((p: Plan) => p.key === planKey)?.name) ||
    PLAN_NAMES[planKey];
  const displayName = name?.trim() || SAMPLE_MEMBER.name;
  const [first, ...rest] = displayName.split(' ');

  return (
    <div className="mx-auto w-full max-w-md" style={{ paddingBottom: NAV_CLEARANCE }}>
      <PageHeader
        bleed={false}
        title="Me"
        subtitle={
          <span className="inline-flex items-center rounded-full bg-pale-rose px-2.5 py-0.5 text-[12px] font-semibold text-burgundy">
            {planName}
          </span>
        }
      />
      {/* Hero: her photo (private, task 1.11) or the monogram of her first name. */}
      <section
        aria-label="Your profile"
        className="relative overflow-hidden rounded-b-[40px] bg-[radial-gradient(120%_70%_at_85%_0%,color-mix(in_srgb,var(--color-gold)_22%,transparent),transparent_60%),linear-gradient(180deg,var(--color-blush)_0%,var(--color-rose)_40%,var(--color-blush)_100%)] px-6 pb-16 text-center"
        style={{ paddingTop: '0.75rem' }}
      >
        <m.div
          className="relative mx-auto w-fit"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <ProfilePhoto name={displayName} now={now} />
        </m.div>
        <h2 className="type-title relative mt-4 text-plum">
          <span className="type-accent text-burgundy">{first}</span>
          {rest.length > 0 && ` ${rest.join(' ')}`}
        </h2>
        {email && <p className="type-meta relative mt-1 text-muted">{email}</p>}
      </section>

      <div className="relative -mt-10 px-6">
        <PlanCard
          planName={planName}
          planKey={planKey}
          subscription={planKey === 'essential' ? null : sub}
          now={now}
          onManage={onOpenMembership}
        />

        <Stagger className="mt-5 grid grid-cols-3 gap-3">
          <StatTile icon={<DropGlyph />} value={stats.streak} label="day streak" />
          <StatTile
            icon={<CalendarHeart className="h-4 w-4" strokeWidth={1.8} />}
            value={stats.visitsKept}
            label="visits kept"
          />
          <StatTile
            icon={<Leaf className="h-4 w-4" strokeWidth={1.8} />}
            value={stats.stepsDone}
            label="steps done"
          />
        </Stagger>

        {/* Beauty profile */}
        <section className="mt-8" aria-labelledby="beauty-profile">
          <div className="mb-2 flex items-end justify-between ps-1">
            <h2 id="beauty-profile" className="type-subhead text-plum">
              Your beauty profile
            </h2>
            <button
              type="button"
              onClick={onEditAnswers}
              className="type-label min-h-12 min-w-12 cursor-pointer px-2 text-burgundy underline decoration-gold/60 underline-offset-4"
            >
              Edit
            </button>
          </div>
          <Card className="divide-y divide-line/70 px-4 py-1">
            {profile.map((group) => (
              <div key={group.group} className="flex items-start gap-3 py-3">
                <IconBadge tone="rose" size={34}>
                  {PROFILE_ICONS[group.group]}
                </IconBadge>
                <div className="min-w-0 flex-1">
                  <p className="type-eyebrow text-muted">{group.label}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {group.chips.map((c) => (
                      <Chip key={c}>{c}</Chip>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </Card>
        </section>

        {/* Settings */}
        <div className="mt-8 space-y-6">
          <ListGroup title="Settings">
            <ListRow
              icon={<ShieldCheck className={ICON} strokeWidth={1.8} />}
              label="Account and privacy"
              onPress={onOpenAccount ?? (() => undefined)}
            />
            <ListRow
              icon={<Crown className={ICON} strokeWidth={1.8} />}
              label="Membership"
              value={planName}
              onPress={onOpenMembership}
            />
            <ListRow
              icon={<Bell className={ICON} strokeWidth={1.8} />}
              label="Reminders and quiet hours"
              onPress={onOpenReminders ?? (() => undefined)}
            />
            {/* English only at launch: shown as information, not a button. */}
            <ListRow
              icon={<Languages className={ICON} strokeWidth={1.8} />}
              label="Language"
              value="English"
            />
            <ListRow
              icon={<LifeBuoy className={ICON} strokeWidth={1.8} />}
              label="Help"
              onPress={onOpenHelp ?? (() => undefined)}
            />
            <ListRow
              icon={<FileText className={ICON} strokeWidth={1.8} />}
              label="Terms of Use"
              onPress={onOpenTerms ?? (() => undefined)}
            />
            <ListRow
              icon={<Lock className={ICON} strokeWidth={1.8} />}
              label="Privacy Policy"
              onPress={onOpenPrivacyPolicy ?? (() => undefined)}
            />
          </ListGroup>
          <ListGroup>
            <ListRow
              icon={<LogOut className={ICON} strokeWidth={1.8} />}
              label="Log out"
              tone="accent"
              onPress={onLogOut ?? (() => undefined)}
            />
          </ListGroup>
        </div>

        <footer className="mt-10 flex flex-col items-center gap-2 text-center">
          <DewdropMark className="h-8 w-6 opacity-70" />
          <p className="type-meta text-muted">Poise and Dew, version {__APP_VERSION__}</p>
        </footer>
      </div>
    </div>
  );
}

function DropGlyph() {
  return (
    <svg viewBox="0 0 88 112" aria-hidden="true" className="h-4 w-3.5">
      <path d={DROP_PATH} fill="currentColor" />
    </svg>
  );
}

function StatTile({ icon, value, label }: { icon: ReactNode; value: number; label: string }) {
  return (
    <StaggerItem>
      <Card className="flex h-full flex-col px-3 pt-3 pb-3.5">
        <span aria-hidden="true" className="text-burgundy/80">
          {icon}
        </span>
        <CountUp value={value} className="type-numeral mt-2 text-[32px] text-burgundy" />
        <span className="type-meta mt-1 text-[12px] leading-tight text-muted">{label}</span>
      </Card>
    </StaggerItem>
  );
}

/** Her plan as a card: name, status, renewal date, days used, and Manage. */
function PlanCard({
  planName,
  planKey,
  subscription,
  now,
  onManage,
}: {
  planName: string;
  planKey: PlanKey;
  subscription: Subscription | null;
  now: Date;
  onManage: () => void;
}) {
  const reduced = useReducedMotionSafe();
  const progress = subscription ? periodProgress(subscription.currentPeriodEnd, now) : null;
  const status = !subscription
    ? 'Free plan'
    : subscription.status === 'cancelled'
      ? 'Cancelled, ends soon'
      : 'Active';
  return (
    <m.section
      aria-label="Your plan"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-[24px] bg-[radial-gradient(90%_70%_at_100%_0%,color-mix(in_srgb,var(--color-gold)_45%,transparent),transparent_55%),linear-gradient(145deg,var(--color-burgundy)_0%,color-mix(in_srgb,var(--color-burgundy)_65%,var(--color-plum))_100%)] p-5 text-surface shadow-lift"
    >
      <svg
        viewBox="0 0 88 112"
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -bottom-12 h-52 w-44 text-surface/[0.08]"
      >
        <path d={DROP_PATH} fill="currentColor" />
      </svg>
      {!reduced && (
        <m.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--color-surface)_28%,transparent),transparent)]"
          initial={{ x: '-150%' }}
          animate={{ x: '420%' }}
          transition={{ duration: 1.4, delay: 0.7, ease: [0.4, 0, 0.2, 1] }}
        />
      )}
      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <span className="type-eyebrow text-surface/80">Your plan</span>
          <span
            data-testid="plan-status"
            className="type-eyebrow rounded-full border border-surface/30 px-2.5 py-1 text-[10px] text-surface"
          >
            {status}
          </span>
        </div>
        <p className="type-display mt-4 text-surface">{planName}</p>
        {subscription && progress && (
          <div className="mt-3">
            <div
              role="progressbar"
              aria-label="Days used this period"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.used}
              aria-valuetext={`Day ${progress.used} of ${progress.total}`}
              className="h-1.5 overflow-hidden rounded-full bg-surface/25"
            >
              <span
                className="block h-full rounded-full bg-gold"
                style={{ width: `${(progress.used / progress.total) * 100}%` }}
              />
            </div>
            <p className="type-meta mt-1.5 text-[12px] text-surface/80">
              {progress.left === 1 ? '1 day left' : `${progress.left} days left`}
            </p>
          </div>
        )}
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            {subscription ? (
              <>
                <p className="type-eyebrow text-[10px] text-surface/70">
                  {subscription.status === 'cancelled' ? 'Ends on' : 'Renews on'}
                </p>
                <p className="type-label mt-0.5 text-surface">
                  {formatDay(subscription.currentPeriodEnd)}
                </p>
              </>
            ) : (
              <p className="type-meta text-surface/85">
                {planKey === 'essential' ? 'Upgrade any time.' : ''}
              </p>
            )}
          </div>
          <m.button
            type="button"
            onClick={onManage}
            whileTap={{ scale: 0.95 }}
            className="type-label inline-flex min-h-12 cursor-pointer items-center rounded-full bg-surface px-5 text-[14px] text-burgundy shadow-card"
          >
            Manage
          </m.button>
        </div>
      </div>
    </m.section>
  );
}
