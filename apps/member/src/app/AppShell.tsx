import {
  BottomNav,
  CLIENT_ICONS,
  MeIcon,
  NavIcon,
  PageTransition,
  TodayIcon,
  type BottomNavItem,
} from '@poise/ui';
import { AnimatePresence } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { SAMPLE_INITIAL_DONE, SAMPLE_STEPS, type RoutinePart } from '../sample/data';
import { Calendar } from '../screens/Calendar';
import { Me } from '../screens/Me';
import { Membership } from '../screens/Membership';
import { Reminders } from '../screens/Reminders';
import { Routines } from '../screens/Routines';
import { Splash } from '../screens/Splash';
import { Today } from '../screens/Today';
import { WelcomeSurvey } from '../screens/WelcomeSurvey';
import { initialScreen, initialTicks } from './devParams';
import { LoadingScreen } from './LoadingScreen';
import { markSplashShown, shouldShowSplash, useAppReady } from './splash';
import { tabFor, type ScreenId, type TabId } from './navigation';
import { TimeOfDayBackdrop } from './TimeOfDayBackdrop';
import { useNow } from './useNow';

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
    id: 'reminders',
    label: 'Reminders',
    icon: (active) => <NavIcon src={CLIENT_ICONS.reminders} active={active} />,
  },
  { id: 'me', label: 'Me', icon: (active) => <MeIcon active={active} /> },
];

function startingDone(): Record<string, boolean> {
  const ticks = initialTicks();
  if (ticks === null) return { ...SAMPLE_INITIAL_DONE };
  const morning = SAMPLE_STEPS.filter((s) => s.part === 'morning').slice(0, ticks);
  return Object.fromEntries(morning.map((s) => [s.id, true]));
}

export function AppShell() {
  const now = useNow();
  const appReady = useAppReady();
  // Cold start only: decided once at mount.
  const [splash, setSplash] = useState(shouldShowSplash);
  const [revealed, setRevealed] = useState(() => !splash);
  useEffect(() => {
    if (splash) markSplashShown();
  }, [splash]);
  const onReveal = useCallback(() => setRevealed(true), []);
  const onSplashDone = useCallback(() => setSplash(false), []);
  const [screen, setScreen] = useState<ScreenId>(initialScreen);
  const [routinePart, setRoutinePart] = useState<RoutinePart>('morning');
  // Shared tick state: Today, the dewdrop and the week drops update together.
  const [done, setDone] = useState<Record<string, boolean>>(startingDone);

  const toggle = (id: string, next: boolean) => setDone((d) => ({ ...d, [id]: next }));
  const go = (next: ScreenId) => setScreen(next);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [screen]);

  const activeTab = tabFor(screen);

  return (
    <>
      <TimeOfDayBackdrop now={now} />
      {splash && <LoadingScreen ready={appReady} onReveal={onReveal} onDone={onSplashDone} />}
      {revealed && (
        <>
          <main>
            <AnimatePresence mode="wait" initial={false}>
              <PageTransition key={screen}>
                {screen === 'today' && (
                  <Today
                    now={now}
                    done={done}
                    onToggle={toggle}
                    onOpenCalendar={() => go('calendar')}
                    onOpenEvening={() => {
                      setRoutinePart('evening');
                      go('routines');
                    }}
                  />
                )}
                {screen === 'calendar' && <Calendar now={now} />}
                {screen === 'routines' && (
                  <Routines done={done} onToggle={toggle} initialPart={routinePart} />
                )}
                {screen === 'reminders' && <Reminders />}
                {screen === 'me' && (
                  <Me
                    onOpenMembership={() => go('membership')}
                    onEditAnswers={() => go('survey')}
                  />
                )}
                {screen === 'membership' && <Membership onBack={() => go('me')} />}
                {screen === 'survey' && (
                  <WelcomeSurvey onSkip={() => go('today')} onContinue={() => go('me')} />
                )}
                {screen === 'splash' && <Splash />}
              </PageTransition>
            </AnimatePresence>
          </main>
          {activeTab && (
            <BottomNav
              items={NAV_ITEMS}
              active={activeTab}
              onSelect={(id) => {
                if (id === 'routines') setRoutinePart('morning');
                go(id);
              }}
            />
          )}
        </>
      )}
    </>
  );
}
