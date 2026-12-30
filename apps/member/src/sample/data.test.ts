import { SAMPLE_REMINDERS, hasReminderDueToday } from './data';

describe('reminder due today (bell dot)', () => {
  it('is true when a switched-on reminder falls due today', () => {
    expect(hasReminderDueToday(SAMPLE_REMINDERS)).toBe(true);
  });
  it('ignores reminders that are off or not due today', () => {
    expect(hasReminderDueToday(SAMPLE_REMINDERS.map((r) => ({ ...r, dueToday: false })))).toBe(
      false,
    );
    expect(hasReminderDueToday(SAMPLE_REMINDERS.map((r) => ({ ...r, on: false })))).toBe(false);
  });
});
