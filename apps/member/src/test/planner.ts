// Planner props for screens rendered on their own in tests (task 1.13): Amara's sample planner
// on the day `now` falls on, the same data the fake planner service serves.
import { sampleSnapshot } from '../planner/fakeApi';

export function calendarProps(now: Date) {
  const s = sampleSnapshot(now);
  return { now, visits: s.visits, steps: s.steps, intervals: s.intervals, timezone: s.timezone };
}
