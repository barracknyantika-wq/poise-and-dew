import { greetingParts } from '@poise/shared';
import { HeaderBell } from '@poise/ui';

/**
 * Today's own header (build 103 layout): her avatar, "Good morning," over her first name, and
 * the reminders bell. The other tabs use PageHeader; Today keeps this one by choice.
 */
export function TodayHeader({
  now,
  name,
  photo,
  reminderDue,
  onOpenReminders,
  onOpenMe,
}: {
  now: Date;
  name: string | null;
  photo: string | null;
  reminderDue: boolean;
  onOpenReminders: () => void;
  onOpenMe: () => void;
}) {
  const parts = greetingParts(now, name);
  const initial = parts.name?.charAt(0).toUpperCase();
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMe}
          aria-label="Open Me"
          className="-m-0.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-burgundy)_25%,transparent)]"
        >
          <span
            data-testid="today-avatar"
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-pale-rose shadow-[0_0_0_2px_#FFF8F2,0_0_0_3px_var(--color-line)]"
          >
            {photo ? (
              <img src={photo} alt="" className="h-full w-full object-cover" />
            ) : (
              <span aria-hidden="true" className="type-headline text-[20px] text-burgundy">
                {initial ?? ''}
              </span>
            )}
          </span>
        </button>
        <h1 className="min-w-0">
          <span className="block font-sans text-[12.5px] text-muted">
            {parts.salutation}
            {parts.name ? ',' : ''}
          </span>
          {parts.name && (
            <span className="type-headline block truncate text-[30px] leading-[1.05] text-plum">
              {parts.name}
            </span>
          )}
        </h1>
      </div>
      <HeaderBell due={reminderDue} onPress={onOpenReminders} />
    </header>
  );
}
