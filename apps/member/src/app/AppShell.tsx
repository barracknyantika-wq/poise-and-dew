import {
  BottomNav,
  CLIENT_ICONS,
  HeaderAvatar,
  MeIcon,
  NavIcon,
  PageTransition,
  TodayIcon,
  type BottomNavItem,
} from '@poise/ui';
import { AnimatePresence } from 'motion/react';
import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { useKeyboardOpen } from '../auth/useKeyboardOpen';
import { NavChromeProvider, useNavHidden } from './NavChrome';
import type { ForYouCard } from '@poise/shared';
import { SAMPLE_INITIAL_DONE, SAMPLE_STEPS, type SampleStep } from '../sample/data';
import { Account } from '../screens/Account';
import { Calendar } from '../screens/Calendar';
import { Help } from '../screens/Help';
import { Legal } from '../screens/Legal';
import { Lounge } from '../screens/Lounge';
import { meStats } from '../sample/planner';
import { SAMPLE_MEMBER } from '../sample/data';
import { Me } from '../screens/Me';
import { Membership } from '../screens/Membership';
import { Reminders } from '../screens/Reminders';
import { Routines } from '../screens/Routines';
import { usePlanLimits } from '../account/usePlanLimits';
import { Splash } from '../screens/Splash';
import { Today } from '../screens/Today';
import { WelcomeSurvey } from '../screens/WelcomeSurvey';
import { beautyProfile } from '../survey/profile';
import { useSurvey } from '../survey/SurveyProvider';
import { useAvatarPhoto } from '../avatar/AvatarProvider';
import { initialScreen, initialTicks } from './devParams';
import { tabFor, type ScreenId, type TabId } from './navigation';

const NAV_ITEMS: BottomNavItem<TabId>[] = [
  { id: 'today', label: 'Today', icon: (active) => <TodayIcon active={active} /> },
  {
    id: 'calendar',
    label: 'Calendar',
    icon: (active) => <NavIcon src={CLIENT_ICONS.calendar} active={active} />,
  },
  {
    id: 'routines',
    label: 'Routines',
    icon: (active) => <NavIcon src={CLIENT_ICONS.routines} active={active} />,
  },
  {
    id: 'lounge',
    label: 'Lounge',
    icon: (active) => <NavIcon src={CLIENT_ICONS.community} active={active} />,
  },
  { id: 'me', label: 'Me', icon: (active) => <MeIcon active={active} /> },
];

function startingDone(): Record<string, boolean> {
  const ticks = initialTicks();
  if (ticks === null) return { ...SAMPLE_INITIAL_DONE };
  const morning = SAMPLE_STEPS.filter((s) => s.part === 'morning').slice(0, ticks);
  return Object.fromEntries(morning.map((s) => [s.id, true]));
}

/** The signed-in app: five tabs and the screens pushed from them. Rendered only with a session. */
export function AppShell({ now }: { now: Date }) {
  return (
    <NavChromeProvider>
      <Shell now={now} />
    </NavChromeProvider>
  );
}

function Shell({ now }: { now: Date }) {
  const auth = useAuth();
  const keyboardOpen = useKeyboardOpen();
  const navHiddenByFlow = useNavHidden();
  const survey = useSurvey();
  const photo = useAvatarPhoto();
  const limits = usePlanLimits(now);
  const [screen, setScreen] = useState<ScreenId>(initialScreen);
  // Shared tick state: Today, the dewdrop and the week drops update together.
  const [done, setDone] = useState<Record<string, boolean>>(startingDone);
  // Her steps. Local until the Phase 3 data layer writes routine_steps.
  const [steps, setSteps] = useState<SampleStep[]>(SAMPLE_STEPS);

  const addSuggestion = (card: ForYouCard) =>
    setSteps((current) =>
      current.some((s) => s.suggestionId === card.id)
        ? current
        : [
            ...current,
            {
              id: `fy-${card.id}`,
              name: card.step.name,
              detail: card.step.detail,
              time: card.step.time,
              part: card.step.part,
              area: card.area,
              suggestionId: card.id,
            },
          ],
    );

  const addStep = (step: Pick<SampleStep, 'name' | 'time' | 'part'>) =>
    setSteps((current) => [
      ...current,
      { id: `own-${current.length}-${Date.now()}`, detail: '', area: 'other', ...step },
    ]);

  const toggle = (id: string, next: boolean) => setDone((d) => ({ ...d, [id]: next }));
  const go = (next: ScreenId) => setScreen(next);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  const activeTab = tabFor(screen);

  return (
    <>
      {auth.offline && <OfflineBanner />}
      <main>
        <AnimatePresence mode="wait" initial={false}>
          <PageTransition key={screen}>
            {screen === 'today' && (
              <Today
                now={now}
                photo={photo}
                done={done}
                onToggle={toggle}
                onOpenCalendar={() => go('calendar')}
                onOpenReminders={() => go('reminders')}
                onOpenMe={() => go('me')}
                steps={steps}
                survey={survey.answers}
                {...(survey.answers?.displayName ? { name: survey.answers.displayName } : {})}
                onAddSuggestion={addSuggestion}
                onOpenEvening={() => go('routines')}
              />
            )}
            {screen === 'calendar' && <Calendar now={now} maxVisits={limits.maxVisitsPerMonth} />}
            {screen === 'routines' && (
              <Routines
                done={done}
                onToggle={toggle}
                steps={steps}
                now={now}
                maxSteps={limits.maxRoutineSteps}
                onAddStep={addStep}
                onUpdateStep={(next) =>
                  setSteps((current) => current.map((s) => (s.id === next.id ? next : s)))
                }
                onOpenReminders={() => go('reminders')}
              />
            )}
            {screen === 'reminders' && <Reminders onBack={() => go('today')} />}
            {screen === 'lounge' && (
              <Lounge
                onOpenMembership={() => go('membership')}
                onLater={() => go('today')}
                now={now}
                headerAvatar={
                  <HeaderAvatar
                    name={survey.answers?.displayName || SAMPLE_MEMBER.name}
                    photo={photo ?? undefined}
                    onPress={() => go('me')}
                    size="lg"
                  />
                }
              />
            )}
            {screen === 'me' && (
              <Me
                onOpenMembership={() => go('membership')}
                onEditAnswers={() => go('survey')}
                onOpenReminders={() => go('reminders')}
                onOpenTerms={() => go('terms')}
                onOpenPrivacyPolicy={() => go('privacy')}
                profile={beautyProfile(survey.answers)}
                name={survey.answers?.displayName}
                email={auth.user?.email}
                now={now}
                stats={meStats(now, steps, done)}
                onOpenHelp={() => go('help')}
                onOpenAccount={() => go('account')}
                onLogOut={() => void auth.signOut()}
              />
            )}
            {screen === 'membership' && <Membership onBack={() => go('me')} now={now} />}
            {screen === 'help' && <Help onBack={() => go('me')} />}
            {screen === 'account' && (
              <Account
                onBack={() => go('me')}
                onOpenTerms={() => go('terms')}
                onOpenPrivacyPolicy={() => go('privacy')}
              />
            )}
            {screen === 'survey' && (
              <WelcomeSurvey onClose={() => go('me')} onDone={() => go('me')} />
            )}
            {screen === 'terms' && <Legal doc="terms" onBack={() => go('me')} />}
            {screen === 'privacy' && <Legal doc="privacy" onBack={() => go('me')} />}
            {screen === 'splash' && <Splash />}
          </PageTransition>
        </AnimatePresence>
      </main>
      {activeTab && (
        <BottomNav
          items={NAV_ITEMS}
          active={activeTab}
          hidden={keyboardOpen || navHiddenByFlow}
          onSelect={go}
        />
      )}
    </>
  );
}

function OfflineBanner() {
  return (
    <div
      role="status"
      className="type-meta fixed inset-x-0 top-0 z-50 flex justify-center"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.5rem)' }}
    >
      <span className="rounded-full bg-plum/90 px-4 py-1.5 text-surface shadow-card">
        You are offline. Your day is saved on this phone.
      </span>
    </div>
  );
}
