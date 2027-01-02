import {
  NAV_CLEARANCE,
  CountUp,
  HeaderBell,
  ListRow,
  PageHeader,
  Stagger,
  StaggerItem,
} from '@poise/ui';
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  Check,
  ChevronRight,
  Crown,
  Droplet,
  Droplets,
  FileText,
  Flower2,
  Footprints,
  Gem,
  Heart,
  Languages,
  Leaf,
  LifeBuoy,
  Lock,
  LogOut,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Waves,
} from 'lucide-react';
import { m } from 'motion/react';
import type { ReactNode } from 'react';
import { useLoad } from '../account/AccountProvider';
import { ProfilePhoto } from './me/ProfilePhoto';
import { loadPlans, loadSubscription } from '../account/api';
import { currentPlan, type Plan, type PlanKey, type Subscription } from '../account/api';
import { SAMPLE_ME, SAMPLE_MEMBER } from '../sample/data';
import type { MeStats } from '../planner/derive';
import { NOT_ANSWERED } from '../survey/profile';

const ICON = 'h-[17px] w-[17px]';

/** The chips on Your Beauty Profile: her skin type, hair type and nail type, each with an icon. */
const CHIP_ICONS: Record<string, ReactNode> = {
  skin: <Droplets className="h-4 w-4" strokeWidth={1.8} />,
  hair: <Waves className="h-4 w-4" strokeWidth={1.8} />,
  nails: <Gem className="h-4 w-4" strokeWidth={1.8} />,
};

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

/** White cards with a soft shadow and no hard border (task 1.14). */
const CARD = 'rounded-[24px] bg-surface shadow-[0_14px_34px_-22px_rgba(59,34,48,0.35)]';

export interface MeProps {
  onOpenMembership: () => void;
  onEditAnswers: () => void;
  onOpenAccount?: () => void;
  onOpenReminders?: () => void;
  onOpenHelp?: () => void;
  onOpenTerms?: () => void;
  onOpenPrivacyPolicy?: () => void;
  onLogOut?: () => void;
  /** Her first name, already in Title Case (displayName), falling back to the sample member. */
  name?: string | null;
  email?: string | null;
  now?: Date;
  stats?: MeStats;
  /** Her beauty profile (from her survey answers). */
  profile?: ReadonlyArray<{ group: string; label: string; chips: readonly string[] }>;
  /** Something is due today: the bell shows its dot, as on Today. */
  reminderDue?: boolean;
}

/**
 * Me (task 1.14 redesign): the header with the bell, her profile card, the plan card, three
 * stats, her beauty profile, settings, Log out and the tagline. Real data, sample fallback.
 */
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
  reminderDue = false,
}: MeProps) {
  const subscription = useLoad(loadSubscription);
  const plans = useLoad(loadPlans);
  const sub = subscription.status === 'ready' ? subscription.value : null;
  const planKey = currentPlan(sub, now);
  const planName =
    (plans.status === 'ready' && plans.value.find((p: Plan) => p.key === planKey)?.name) ||
    PLAN_NAMES[planKey];
  const shownName = name?.trim() || SAMPLE_MEMBER.name;
  const chips = profile
    .filter((g) => g.group in CHIP_ICONS)
    .map((g) => ({ group: g.group, label: g.chips[0] }))
    .filter((c): c is { group: string; label: string } => !!c.label && c.label !== NOT_ANSWERED);

  return (
    <div
      className="relative mx-auto w-full max-w-md bg-[radial-gradient(70%_38%_at_100%_0%,color-mix(in_srgb,var(--color-rose)_85%,transparent),transparent_70%)]"
      style={{ paddingBottom: NAV_CLEARANCE }}
    >
      <PageHeader
        bleed={false}
        title="Me"
        subtitle={
          <span className="inline-flex items-center gap-1.5 font-serif text-[17px] text-muted italic">
            Your beauty journey
            <Heart className="h-3.5 w-3.5 text-burgundy" strokeWidth={1.8} aria-hidden="true" />
          </span>
        }
        actions={
          <HeaderBell due={reminderDue} onPress={onOpenReminders ?? (() => undefined)} size="lg" />
        }
      />

      <div className="space-y-5 px-5">
        {/* Profile card: her photo (or initial), name, email and plan chip. */}
        <m.section
          aria-label="Your profile"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#F6E4E6_0%,#FBF1EE_55%,#F1DDD9_100%)] p-5 shadow-[0_14px_34px_-22px_rgba(59,34,48,0.35)]"
        >
          <Leaf
            aria-hidden="true"
            className="pointer-events-none absolute -right-6 -bottom-8 h-40 w-40 rotate-[-20deg] text-burgundy opacity-[0.07]"
            strokeWidth={1.2}
          />
          <div className="relative">
            <ProfilePhoto
              name={shownName}
              now={now}
              size={88}
              aside={
                <>
                  <h2 className="type-title truncate text-plum">{shownName}</h2>
                  {email && <p className="type-meta truncate text-muted">{email}</p>}
                  <button
                    type="button"
                    onClick={onOpenMembership}
                    aria-label={`${planName} Plan, open Membership`}
                    className="-ms-1 flex min-h-12 cursor-pointer items-center"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/85 py-1 ps-2.5 pe-1.5 text-[13px] font-semibold text-burgundy shadow-card">
                      <Crown className="h-3.5 w-3.5 text-gold" strokeWidth={2} aria-hidden="true" />
                      {planName} Plan
                      <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    </span>
                  </button>
                </>
              }
            />
          </div>
        </m.section>

        <PlanCard
          planName={planName}
          planKey={planKey}
          subscription={planKey === 'essential' ? null : sub}
          onManage={onOpenMembership}
        />

        <Stagger className="grid grid-cols-3 gap-3">
          <StatTile
            icon={<Droplet className="h-4 w-4" strokeWidth={1.9} />}
            corner={<TrendingUp className="h-3 w-3" strokeWidth={2} />}
            value={stats.streak}
            label="day streak"
          />
          <StatTile
            icon={<CalendarCheck className="h-4 w-4" strokeWidth={1.9} />}
            corner={<Check className="h-3 w-3" strokeWidth={2.4} />}
            value={stats.visitsKept}
            label="visits kept"
          />
          <StatTile
            icon={<Footprints className="h-4 w-4" strokeWidth={1.9} />}
            corner={<Sparkles className="h-3 w-3" strokeWidth={2} />}
            value={stats.stepsDone}
            label="steps done"
          />
        </Stagger>

        {/* Your Beauty Profile */}
        <section aria-labelledby="beauty-profile" className={`${CARD} px-5 pt-3 pb-5`}>
          <div className="flex items-center justify-between">
            <h2 id="beauty-profile" className="type-subhead text-plum">
              Your Beauty Profile
            </h2>
            {chips.length > 0 && (
              <button
                type="button"
                onClick={onEditAnswers}
                className="type-label -me-2 flex min-h-12 cursor-pointer items-center gap-0.5 px-2 text-burgundy"
              >
                Edit
                <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </div>
          {chips.length > 0 ? (
            <>
              <ul className="mt-1 flex flex-wrap gap-2">
                {chips.map((c) => (
                  <li
                    key={c.group}
                    className="inline-flex items-center gap-1.5 rounded-full bg-pale-rose px-3 py-1.5 text-[13.5px] font-medium text-plum"
                  >
                    <span aria-hidden="true" className="text-burgundy">
                      {CHIP_ICONS[c.group]}
                    </span>
                    {c.label}
                  </li>
                ))}
              </ul>
              <p className="type-meta mt-3 text-muted">Personalised tips and routines for you.</p>
            </>
          ) : (
            <button
              type="button"
              onClick={onEditAnswers}
              className="type-label mt-3 flex min-h-12 w-full cursor-pointer items-center justify-center rounded-full bg-burgundy px-5 text-surface shadow-card"
            >
              Take the survey
            </button>
          )}
        </section>

        {/* Settings */}
        <section aria-labelledby="settings-title">
          <div className="mb-2 flex items-end justify-between px-1">
            <h2 id="settings-title" className="type-subhead text-plum">
              Settings
            </h2>
            <span className="inline-flex items-center gap-1.5 font-serif text-[16px] text-muted italic">
              Look good. Feel great.
              <Heart className="h-3.5 w-3.5 text-burgundy" strokeWidth={1.8} aria-hidden="true" />
            </span>
          </div>
          <ul className={`${CARD} divide-y divide-line/60 overflow-hidden`}>
            <ListRow
              icon={<ShieldCheck className={ICON} strokeWidth={1.8} />}
              label="Account and privacy"
              detail="Manage your account settings"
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
              detail="Set your preferences"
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
              detail="Get support and FAQs"
              onPress={onOpenHelp ?? (() => undefined)}
            />
            <ListRow
              icon={<FileText className={ICON} strokeWidth={1.8} />}
              label="Terms of Use"
              detail="Read our terms"
              onPress={onOpenTerms ?? (() => undefined)}
            />
            <ListRow
              icon={<Lock className={ICON} strokeWidth={1.8} />}
              label="Privacy Policy"
              detail="Learn how we protect your data"
              onPress={onOpenPrivacyPolicy ?? (() => undefined)}
            />
          </ul>
        </section>

        <ul className={`${CARD} overflow-hidden`}>
          <ListRow
            icon={<LogOut className={ICON} strokeWidth={1.8} />}
            label="Log out"
            tone="accent"
            onPress={onLogOut ?? (() => undefined)}
          />
        </ul>

        <footer className="flex flex-col items-center gap-2 pt-4 text-center">
          <div className="flex items-center gap-3 text-burgundy/70" aria-hidden="true">
            <span className="h-px w-12 bg-line" />
            <Flower2 className="h-4 w-4" strokeWidth={1.6} />
            <span className="h-px w-12 bg-line" />
          </div>
          <p className="font-serif text-[17px] text-plum italic">Beauty. Wellness. You.</p>
          <p className="type-meta text-[11.5px] text-muted">Version {__APP_VERSION__}</p>
        </footer>
      </div>
    </div>
  );
}

function StatTile({
  icon,
  corner,
  value,
  label,
}: {
  icon: ReactNode;
  corner: ReactNode;
  value: number;
  label: string;
}) {
  return (
    <StaggerItem>
      <div className={`${CARD} relative flex h-full flex-col px-3 pt-3 pb-3.5`}>
        <span
          aria-hidden="true"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-rose text-burgundy"
        >
          {icon}
        </span>
        <span aria-hidden="true" className="absolute top-3 right-3 text-gold">
          {corner}
        </span>
        <CountUp value={value} className="type-numeral mt-2 text-[30px] text-burgundy" />
        <span className="type-meta mt-0.5 text-[12px] leading-tight text-muted">{label}</span>
      </div>
    </StaggerItem>
  );
}

/** Her plan: name, a short line, and Manage. */
function PlanCard({
  planName,
  planKey,
  subscription,
  onManage,
}: {
  planName: string;
  planKey: PlanKey;
  subscription: Subscription | null;
  onManage: () => void;
}) {
  const line = subscription
    ? `${subscription.status === 'cancelled' ? 'Ends' : 'Renews'} ${formatDay(subscription.currentPeriodEnd)}`
    : planKey === 'essential'
      ? 'Upgrade anytime.'
      : '';
  return (
    <m.section
      aria-label="Your plan"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#7C3A4E_0%,#5E2A3B_100%)] p-5 text-surface shadow-lift"
    >
      <Leaf
        aria-hidden="true"
        className="pointer-events-none absolute -right-4 -bottom-10 h-40 w-40 rotate-[-24deg] text-surface opacity-[0.08]"
        strokeWidth={1.2}
      />
      <div className="relative flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="type-eyebrow text-[11px] tracking-[0.14em] text-surface/75">YOUR PLAN</p>
          <p className="type-display mt-1 text-surface">{planName}</p>
          {line && (
            <p data-testid="plan-line" className="type-meta mt-0.5 text-surface/85">
              {line}
            </p>
          )}
        </div>
        <m.button
          type="button"
          onClick={onManage}
          whileTap={{ scale: 0.95 }}
          className="type-label inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-surface px-5 text-[14px] text-burgundy shadow-card"
        >
          Manage
          <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </m.button>
      </div>
    </m.section>
  );
}
