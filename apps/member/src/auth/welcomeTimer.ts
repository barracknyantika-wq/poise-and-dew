/**
 * The Welcome slides' autoplay clock, as a pure reducer so the rules are testable:
 * each slide shows for SLIDE_MS, the last loops back to the first, a swipe restarts the clock,
 * and any hold (a press on the photo, the app in the background, Welcome left, focus inside
 * the carousel) pauses it. With reduced motion there is no autoplay at all.
 */

export const SLIDE_MS = 5000;
/** A frame longer than this (a stalled tab) counts as this long, so slides never skip. */
export const MAX_FRAME_MS = 250;

export type HoldReason = 'press' | 'hidden' | 'away' | 'focus';

export interface WelcomeTimerState {
  count: number;
  index: number;
  /** Time the current slide has shown while running (ms). */
  elapsed: number;
  holds: readonly HoldReason[];
  reduced: boolean;
  /** Bumps on every slide change, so the progress bar restarts even on a swipe to the same slide. */
  cycle: number;
}

export type WelcomeTimerAction =
  | { type: 'tick'; dt: number }
  | { type: 'swipe'; index: number }
  /** Next or previous slide from wherever it is now (a swipe or an arrow key). */
  | { type: 'step'; delta: 1 | -1 }
  | { type: 'hold'; reason: HoldReason }
  | { type: 'release'; reason: HoldReason }
  | { type: 'reduced'; value: boolean };

export function initialWelcomeTimer(count: number, reduced = false): WelcomeTimerState {
  return { count, index: 0, elapsed: 0, holds: [], reduced, cycle: 0 };
}

/** True while the clock moves: autoplay allowed and nothing holds it. */
export function isRunning(state: WelcomeTimerState): boolean {
  return !state.reduced && state.holds.length === 0 && state.count > 1;
}

const wrap = (i: number, count: number) => ((i % count) + count) % count;

export function welcomeTimer(
  state: WelcomeTimerState,
  action: WelcomeTimerAction,
): WelcomeTimerState {
  switch (action.type) {
    case 'tick': {
      if (!isRunning(state) || !(action.dt > 0)) return state;
      const elapsed = state.elapsed + Math.min(action.dt, MAX_FRAME_MS);
      if (elapsed < SLIDE_MS) return { ...state, elapsed };
      return {
        ...state,
        index: wrap(state.index + 1, state.count),
        elapsed: 0,
        cycle: state.cycle + 1,
      };
    }
    case 'swipe':
      return {
        ...state,
        index: wrap(action.index, state.count),
        elapsed: 0,
        cycle: state.cycle + 1,
      };
    case 'step':
      return {
        ...state,
        index: wrap(state.index + action.delta, state.count),
        elapsed: 0,
        cycle: state.cycle + 1,
      };
    case 'hold':
      return state.holds.includes(action.reason)
        ? state
        : { ...state, holds: [...state.holds, action.reason] };
    case 'release':
      return state.holds.includes(action.reason)
        ? { ...state, holds: state.holds.filter((r) => r !== action.reason) }
        : state;
    case 'reduced':
      return state.reduced === action.value
        ? state
        : { ...state, reduced: action.value, elapsed: 0 };
  }
}
