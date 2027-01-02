// The streak rule (task 1.7, moved here unchanged in task 1.13 so Today, Me and the rules engine
// share it): full days in a row ending at `end`; an open (partly done) `end` day does not break
// it; days with nothing due neither count nor break it; a week with nothing due ends the search.
import { addDays } from './days';

export interface StreakStep {
  done: boolean;
}

export function streakDays(byDate: Map<string, StreakStep[]>, end: string): number {
  let count = 0;
  let key = end;
  const first = byDate.get(key);
  if (first && first.length > 0 && !first.every((s) => s.done)) key = addDays(key, -1);
  let quiet = 0;
  for (let i = 0; i < 400 && quiet < 7; i++, key = addDays(key, -1)) {
    const steps = byDate.get(key);
    if (!steps || steps.length === 0) {
      quiet++;
      continue;
    }
    quiet = 0;
    if (!steps.every((s) => s.done)) break;
    count++;
  }
  return count;
}
