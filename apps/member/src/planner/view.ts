// How planner rows read on screen (task 1.13).
import type { Completion, Step } from '@poise/shared';
import type { SampleStep } from '../sample/data';

/** "21:05" -> "9:05 PM". */
export function formatTime(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  const meridiem = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${meridiem}`;
}

export const timeLabel = (step: Pick<Step, 'reminderTime'>): string =>
  step.reminderTime ? formatTime(step.reminderTime) : 'Any time';

/** The older screen shape (Today and Me read it until they move to planner rows). */
export const toViewStep = (step: Step): SampleStep => ({
  id: step.id,
  name: step.name,
  detail: step.detail ?? '',
  time: timeLabel(step),
  part: step.part,
  area: step.area,
  ...(step.suggestionId ? { suggestionId: step.suggestionId } : {}),
});

/** Which steps were ticked on a day. */
export function doneOn(completions: Completion[], date: string): Record<string, boolean> {
  const done: Record<string, boolean> = {};
  for (const c of completions) if (c.date === date) done[c.stepId] = true;
  return done;
}
