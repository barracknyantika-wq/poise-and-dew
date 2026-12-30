import {
  MAX_FRAME_MS,
  SLIDE_MS,
  initialWelcomeTimer,
  isRunning,
  welcomeTimer,
  type WelcomeTimerAction,
  type WelcomeTimerState,
} from './welcomeTimer';

const run = (state: WelcomeTimerState, ...actions: WelcomeTimerAction[]) =>
  actions.reduce(welcomeTimer, state);
/** Advance the clock by ms in 100 ms frames, like requestAnimationFrame would. */
const advance = (state: WelcomeTimerState, ms: number) => {
  let s = state;
  for (let t = 0; t < ms; t += 100) s = welcomeTimer(s, { type: 'tick', dt: 100 });
  return s;
};

describe('welcome autoplay timer', () => {
  it('starts on the first slide and moves on after 5 seconds', () => {
    const start = initialWelcomeTimer(3);
    expect(start.index).toBe(0);
    expect(advance(start, SLIDE_MS - 100).index).toBe(0);
    const next = advance(start, SLIDE_MS);
    expect(next.index).toBe(1);
    expect(next.elapsed).toBe(0);
    expect(next.cycle).toBe(1);
  });

  it('loops from the last slide back to the first', () => {
    const s = advance(initialWelcomeTimer(3), SLIDE_MS * 3);
    expect(s.index).toBe(0);
    expect(s.cycle).toBe(3);
  });

  it('pauses while held and resumes where it was on release', () => {
    let s = advance(initialWelcomeTimer(3), 2000);
    s = run(s, { type: 'hold', reason: 'press' });
    expect(isRunning(s)).toBe(false);
    s = advance(s, SLIDE_MS * 2);
    expect(s.index).toBe(0);
    expect(s.elapsed).toBe(2000);
    s = run(s, { type: 'release', reason: 'press' });
    expect(isRunning(s)).toBe(true);
    expect(advance(s, 3000).index).toBe(1);
  });

  it('needs every hold released (background and press together)', () => {
    let s = run(
      initialWelcomeTimer(3),
      { type: 'hold', reason: 'hidden' },
      { type: 'hold', reason: 'press' },
      { type: 'hold', reason: 'press' },
      { type: 'release', reason: 'press' },
    );
    expect(isRunning(s)).toBe(false);
    s = run(s, { type: 'release', reason: 'hidden' });
    expect(isRunning(s)).toBe(true);
  });

  it('a swipe jumps to that slide and restarts the clock', () => {
    let s = advance(initialWelcomeTimer(3), 4000);
    s = run(s, { type: 'swipe', index: 2 });
    expect(s).toMatchObject({ index: 2, elapsed: 0, cycle: 1 });
    expect(advance(s, 4900).index).toBe(2);
    expect(run(s, { type: 'swipe', index: -1 }).index).toBe(2);
    expect(run(s, { type: 'swipe', index: 3 }).index).toBe(0);
  });

  it('steps from the current slide, so two quick swipes move two slides', () => {
    let s = run(initialWelcomeTimer(3), { type: 'step', delta: 1 }, { type: 'step', delta: 1 });
    expect(s).toMatchObject({ index: 2, elapsed: 0, cycle: 2 });
    s = run(s, { type: 'step', delta: 1 });
    expect(s.index).toBe(0);
    expect(run(s, { type: 'step', delta: -1 }).index).toBe(2);
  });

  it('never autoplays with reduced motion, but swiping still works', () => {
    let s = initialWelcomeTimer(3, true);
    expect(isRunning(s)).toBe(false);
    s = advance(s, SLIDE_MS * 4);
    expect(s.index).toBe(0);
    s = run(s, { type: 'swipe', index: 1 });
    expect(s.index).toBe(1);
    expect(advance(s, SLIDE_MS * 2).index).toBe(1);
    // Turning reduced motion off later starts the clock from zero.
    s = run(s, { type: 'reduced', value: false });
    expect(isRunning(s)).toBe(true);
    expect(advance(s, SLIDE_MS).index).toBe(2);
  });

  it('caps a long frame so a stalled phone never skips a slide', () => {
    const s = run(initialWelcomeTimer(3), { type: 'tick', dt: 60_000 });
    expect(s.index).toBe(0);
    expect(s.elapsed).toBe(MAX_FRAME_MS);
    expect(run(initialWelcomeTimer(3), { type: 'tick', dt: Number.NaN }).elapsed).toBe(0);
  });
});
