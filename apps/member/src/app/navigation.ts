export type TabId = 'today' | 'calendar' | 'routines' | 'reminders' | 'me';
export type PushedId = 'membership' | 'survey' | 'splash';
export type ScreenId = TabId | PushedId;

export const TABS: TabId[] = ['today', 'calendar', 'routines', 'reminders', 'me'];

/** Which tab is highlighted while a pushed screen is open. */
export function tabFor(screen: ScreenId): TabId | null {
  if (screen === 'membership') return 'me';
  if (screen === 'survey' || screen === 'splash') return null;
  return screen;
}

export function isScreenId(value: string | null): value is ScreenId {
  return (
    value !== null &&
    ['today', 'calendar', 'routines', 'reminders', 'me', 'membership', 'survey', 'splash'].includes(
      value,
    )
  );
}
