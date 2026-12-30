export type TabId = 'today' | 'calendar' | 'routines' | 'reminders' | 'me';
export type PushedId =
  'membership' | 'survey' | 'splash' | 'privacy_consent' | 'help' | 'account' | 'delete_account';
export type ScreenId = TabId | PushedId;

export const TABS: TabId[] = ['today', 'calendar', 'routines', 'reminders', 'me'];

const SCREENS: ScreenId[] = [
  ...TABS,
  'membership',
  'survey',
  'splash',
  'privacy_consent',
  'help',
  'account',
  'delete_account',
];

/** Which tab is highlighted while a pushed screen is open. */
export function tabFor(screen: ScreenId): TabId | null {
  if (
    screen === 'membership' ||
    screen === 'privacy_consent' ||
    screen === 'help' ||
    screen === 'account' ||
    screen === 'delete_account'
  )
    return 'me';
  if (screen === 'survey' || screen === 'splash') return null;
  return screen;
}

export function isScreenId(value: string | null): value is ScreenId {
  return value !== null && (SCREENS as string[]).includes(value);
}
