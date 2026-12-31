import {
  AvatarRing,
  DewdropMark,
  Card,
  Chip,
  CountUp,
  DROP_PATH,
  IconBadge,
  ListGroup,
  ListRow,
  PageHeader,
  Stagger,
  StaggerItem,
  Switch,
  useReducedMotionSafe,
} from '@poise/ui';
import {
  Bell,
  CreditCard,
  Droplets,
  Gem,
  LifeBuoy,
  LogOut,
  Moon,
  ShieldCheck,
  Sparkles,
  Leaf,
  UserRound,
  Waves,
  CalendarHeart,
} from 'lucide-react';
import { m } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { SAMPLE_ME, SAMPLE_MEMBER } from '../sample/data';

const PROFILE_ICONS: Record<string, ReactNode> = {
  skin: <Droplets className="h-[17px] w-[17px]" strokeWidth={1.8} />,
  hair: <Waves className="h-[17px] w-[17px]" strokeWidth={1.8} />,
  nails: <Gem className="h-[17px] w-[17px]" strokeWidth={1.8} />,
  goals: <Sparkles className="h-[17px] w-[17px]" strokeWidth={1.8} />,
};

export function Me({
  onOpenMembership,
  onEditAnswers,
  onOpenPrivacy,
  onOpenHelp,
  onOpenAccount,
  onLogOut,
  profile = SAMPLE_ME.profile,
}: {
  onOpenMembership: () => void;
  onEditAnswers: () => void;
  onOpenPrivacy?: () => void;
  onOpenHelp?: () => void;
  onOpenAccount?: () => void;
  onLogOut?: () => void;
  /** Her beauty profile chips (from her survey answers). */
  profile?: ReadonlyArray<{ group: string; label: string; chips: readonly string[] }>;
}) {
  const [notifications, setNotifications] = useState(true);
  const [first, ...rest] = SAMPLE_MEMBER.name.split(' ');

  return (
    <div
      className="mx-auto w-full max-w-md"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 7.5rem)' }}
    >
      <PageHeader
        bleed={false}
        title="Me"
        subtitle={
          <span className="inline-flex items-center rounded-full bg-pale-rose px-2.5 py-0.5 text-[12px] font-semibold text-burgundy">
            {SAMPLE_MEMBER.plan}
          </span>
        }
      />
      {/* Hero */}
      <section
        aria-label="Your profile"
        className="relative overflow-hidden rounded-b-[40px] bg-[radial-gradient(120%_70%_at_85%_0%,color-mix(in_srgb,var(--color-gold)_22%,transparent),transparent_60%),linear-gradient(180deg,var(--color-blush)_0%,var(--color-rose)_40%,var(--color-blush)_100%)] px-6 pb-16 text-center"
        style={{ paddingTop: '0.75rem' }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -left-20 h-60 w-60 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-burgundy)_10%,transparent),transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-24 -right-12 h-40 w-40 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-gold)_20%,transparent),transparent_70%)]"
        />
        <m.div
          className="relative mx-auto w-fit"
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <AvatarRing name={SAMPLE_MEMBER.name} size={104} />
        </m.div>
        <h2 className="type-title relative mt-4 text-plum">
          <span className="type-accent text-burgundy">{first}</span>
          {rest.length > 0 && ` ${rest.join(' ')}`}
        </h2>
        <p className="type-meta relative mt-1 text-muted">{SAMPLE_MEMBER.email}</p>
        <p className="type-eyebrow relative mt-3 inline-flex items-center gap-2 text-plum/70">
          <span aria-hidden="true" className="h-px w-4 bg-gold" />
          Member since {SAMPLE_ME.memberSince}
          <span aria-hidden="true" className="h-px w-4 bg-gold" />
        </p>
      </section>

      <div className="relative -mt-10 px-6">
        <MembershipCard onManage={onOpenMembership} />

        <Stagger className="mt-5 grid grid-cols-3 gap-3">
          <StatTile icon={<DropGlyph />} value={SAMPLE_ME.stats.streak} label="day streak" />
          <StatTile
            icon={<Leaf className="h-4 w-4" strokeWidth={1.8} />}
            value={SAMPLE_ME.stats.routinesThisMonth}
            label="routines this month"
          />
          <StatTile
            icon={<CalendarHeart className="h-4 w-4" strokeWidth={1.8} />}
            value={SAMPLE_ME.stats.visitsThisMonth}
            label="visits this month"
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
              className="type-label min-h-11 cursor-pointer px-1 text-burgundy underline decoration-gold/60 underline-offset-4"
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
          <ListGroup title="Account">
            <ListRow
              icon={<UserRound className="h-[17px] w-[17px]" strokeWidth={1.8} />}
              label="Account"
              detail="Email and account deletion"
              onPress={onOpenAccount ?? (() => undefined)}
            />
            <ListRow
              icon={<CreditCard className="h-[17px] w-[17px]" strokeWidth={1.8} />}
              label="Payment history"
              onPress={() => undefined}
            />
          </ListGroup>
          <ListGroup title="Reminders">
            <ListRow
              icon={<Bell className="h-[17px] w-[17px]" strokeWidth={1.8} />}
              label="Notifications"
              detail={notifications ? 'On, even when the app is closed' : 'Off'}
              trailing={
                <Switch checked={notifications} onChange={setNotifications} label="Notifications" />
              }
            />
            <ListRow
              icon={<Moon className="h-[17px] w-[17px]" strokeWidth={1.8} />}
              label="Quiet hours"
              value={SAMPLE_ME.quietHours}
              onPress={() => undefined}
            />
          </ListGroup>
          <ListGroup title="Care">
            <ListRow
              icon={<ShieldCheck className="h-[17px] w-[17px]" strokeWidth={1.8} />}
              label="Privacy and consent"
              onPress={onOpenPrivacy ?? (() => undefined)}
            />
            <ListRow
              icon={<LifeBuoy className="h-[17px] w-[17px]" strokeWidth={1.8} />}
              label="Help and support"
              onPress={onOpenHelp ?? (() => undefined)}
            />
          </ListGroup>
          <ListGroup>
            <ListRow
              icon={<LogOut className="h-[17px] w-[17px]" strokeWidth={1.8} />}
              label="Log out"
              tone="accent"
              onPress={onLogOut ?? (() => undefined)}
            />
          </ListGroup>
        </div>

        <footer className="mt-10 flex flex-col items-center gap-2 text-center">
          <DewdropMark className="h-8 w-6 opacity-70" />
          <p className="type-meta text-muted">Poise and Dew · Version {__APP_VERSION__}</p>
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

/** The membership as a real card: gradient, gold sheen, dewdrop watermark, one light sweep. */
function MembershipCard({ onManage }: { onManage: () => void }) {
  const reduced = useReducedMotionSafe();
  return (
    <m.div
      whileTap={{ scale: 0.985 }}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="relative aspect-[1.62] overflow-hidden rounded-[24px] bg-[radial-gradient(90%_70%_at_100%_0%,color-mix(in_srgb,var(--color-gold)_45%,transparent),transparent_55%),linear-gradient(145deg,var(--color-burgundy)_0%,color-mix(in_srgb,var(--color-burgundy)_65%,var(--color-plum))_100%)] p-5 text-surface shadow-lift"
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
      <div className="relative flex h-full flex-col">
        <div className="flex items-center justify-between">
          <span className="type-eyebrow text-surface/80">Poise and Dew</span>
          <span className="type-eyebrow rounded-full border border-surface/30 px-2.5 py-1 text-[10px] text-surface">
            Member plan
          </span>
        </div>
        <p className="type-display mt-auto text-surface">{SAMPLE_MEMBER.plan}</p>
        <div className="mt-3 flex items-end justify-between">
          <div>
            <p className="type-eyebrow text-[10px] text-surface/70">Renews on</p>
            <p className="type-label mt-0.5 text-surface">{SAMPLE_MEMBER.renews}</p>
          </div>
          <m.button
            type="button"
            onClick={onManage}
            whileTap={{ scale: 0.95 }}
            className="type-label inline-flex min-h-11 cursor-pointer items-center rounded-full bg-surface px-5 text-[14px] text-burgundy shadow-card"
          >
            Manage
          </m.button>
        </div>
      </div>
    </m.div>
  );
}
