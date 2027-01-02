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
import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { useKeyboardOpen } from '../auth/useKeyboardOpen';
import { NavChromeProvider, useNavHidden } from './NavChrome';
import type { ForYouCard } from '@poise/shared';
import { PlannerProvider, usePlanner } from '../planner/PlannerProvider';
import { doneOn, toViewStep } from '../planner/view';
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
import { initialScreen } from './devParams';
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

/** The signed-in app: five tabs and the screens pushed from them. Rendered only with a session. */
export function AppShell({ now }: { now: Date }) {
  const auth = useAuth();
  const memberId = auth.user?.id ?? 'signed-out';
  return (
    <NavChromeProvider>
      <PlannerProvider key={memberId} memberId={memberId} now={now}>
        <Shell now={now} />
      </PlannerProvider>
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
  // Her planner: Today, the dewdrop and the week drops read the same ticks.
  const planner = usePlanner();
  const { snapshot, today } = planner;
  const done = useMemo(() => doneOn(snapshot.completions, today), [snapshot.completions, today]);
  const steps = useMemo(() => snapshot.steps.map(toViewStep), [snapshot.steps]);

  const addSuggestion = (card: ForYouCard) => {
    if (snapshot.steps.some((s) => s.suggestionId === card.id)) return;
    void planner.addStep({
      name: card.step.name,
      detail: card.step.detail,
      part: card.step.part,
      area: card.area,
      suggestionId: card.id,
    });
  };

  const toggle = planner.toggle;
  const go = (next: ScreenId) => setScreen(next);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  const activeTab = tabFor(screen);

  return (
    <>
      {auth.offline && <OfflineBanner />}
      {planner.notice && <PlannerNotice message={planner.notice} onDismiss={planner.clearNotice} />}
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
            {screen === 'calendar' && (
              <Calendar
                now={now}
                visits={snapshot.visits}
                steps={snapshot.steps}
                intervals={snapshot.intervals}
                timezone={planner.timezone}
                status={planner.status}
                onRetry={planner.retry}
                onSaveVisit={planner.saveVisit}
                onDeleteVisit={planner.deleteVisit}
                maxVisits={limits.maxVisitsPerMonth}
              />
            )}
            {screen === 'routines' && (
              <Routines
                steps={snapshot.steps}
                completions={snapshot.completions}
                today={today}
                now={now}
                status={planner.status}
                onRetry={planner.retry}
                onToggle={toggle}
                maxSteps={limits.maxRoutineSteps}
                onAddStep={planner.addStep}
                onUpdateStep={planner.updateStep}
                onDeleteStep={planner.deleteStep}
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

/** A queued change the server refused at sync (a plan limit, in the server's own words). */
function PlannerNotice({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-50 flex justify-center px-4"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.5rem)' }}
    >
      <button
        type="button"
        onClick={onDismiss}
        className="type-meta min-h-12 rounded-full bg-plum/90 px-4 text-surface shadow-card"
      >
        {message}
      </button>
    </div>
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
