import { CLIENT_ICONS, NavIcon } from '@poise/ui';
import { Screen, ScreenTitle } from './parts';

/** The Community Lounge tab. The plan gate and the Care tab arrive with the access check. */
export function Lounge() {
  return (
    <Screen className="flex min-h-[70vh] flex-col items-center justify-center text-center">
      <span className="flex h-24 w-24 items-center justify-center rounded-[28px] border border-line bg-surface text-burgundy shadow-card">
        <NavIcon src={CLIENT_ICONS.community} size={56} />
      </span>
      <ScreenTitle className="mt-6">Community Lounge is coming soon</ScreenTitle>
      <p className="type-body mt-2 max-w-xs text-muted">
        A kind place to talk with women who share your skin, hair and nails.
      </p>
    </Screen>
  );
}
