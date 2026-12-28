import { act, render, renderHook, screen } from '@testing-library/react';
import App from '../App';
import { signedIn } from '../test/services';
import { LoadingScreen } from './LoadingScreen';
import {
  EXIT_MS,
  INTRO_MS,
  REDUCED_MIN_MS,
  markSplashShown,
  resetSplashForTests,
  shouldShowSplash,
  useSplashPhase,
} from './splash';

const reducedMotion = vi.hoisted(() => ({ value: false }));
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, useReducedMotion: () => reducedMotion.value };
});

beforeEach(() => {
  vi.useFakeTimers();
  resetSplashForTests();
  reducedMotion.value = false;
});
afterEach(() => {
  vi.useRealTimers();
});

describe('useSplashPhase', () => {
  it('plays the intro, then fades out and finishes when the app is already ready', () => {
    const { result } = renderHook(() => useSplashPhase({ ready: true, reduced: false }));
    expect(result.current).toBe('intro');
    act(() => vi.advanceTimersByTime(INTRO_MS - 1));
    expect(result.current).toBe('intro');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('exit');
    act(() => vi.advanceTimersByTime(EXIT_MS));
    expect(result.current).toBe('done');
  });

  it('holds on the idle loop until the app is ready', () => {
    const { result, rerender } = renderHook(
      ({ ready }) => useSplashPhase({ ready, reduced: false }),
      {
        initialProps: { ready: false },
      },
    );
    act(() => vi.advanceTimersByTime(INTRO_MS + 5000));
    expect(result.current).toBe('hold');
    rerender({ ready: true });
    expect(result.current).toBe('exit');
    act(() => vi.advanceTimersByTime(EXIT_MS));
    expect(result.current).toBe('done');
  });

  it('is short under reduced motion (static frame, then fade)', () => {
    const { result } = renderHook(() => useSplashPhase({ ready: true, reduced: true }));
    act(() => vi.advanceTimersByTime(REDUCED_MIN_MS));
    expect(result.current).toBe('exit');
  });
});

describe('LoadingScreen', () => {
  it('announces itself as a status with a label and calls onReveal then onDone', () => {
    const onReveal = vi.fn();
    const onDone = vi.fn();
    render(<LoadingScreen ready onReveal={onReveal} onDone={onDone} />);

    const status = screen.getByRole('status', { name: 'Loading Poise and Dew' });
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Poise and Dew')).toBeInTheDocument();
    expect(screen.getByText('Your beauty, on schedule')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(INTRO_MS));
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(EXIT_MS));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('does not finish while the app is not ready', () => {
    const onDone = vi.fn();
    render(<LoadingScreen ready={false} onDone={onDone} />);
    act(() => vi.advanceTimersByTime(INTRO_MS + 10_000));
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  });
});

describe('cold start only', () => {
  it('shows once per boot', () => {
    expect(shouldShowSplash()).toBe(true);
    markSplashShown();
    expect(shouldShowSplash()).toBe(false);
  });

  it('plays on cold start, reveals the app, and does not replay when the app remounts', async () => {
    const first = render(<App services={signedIn()} />);
    expect(screen.getByRole('status', { name: 'Loading Poise and Dew' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
    // Let the stored session load (promises, not timers) while the intro plays.
    await act(async () => {});

    // The exit timer starts after the intro's re-render, so advance in two steps.
    act(() => vi.advanceTimersByTime(INTRO_MS));
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument(); // revealed under the fade
    act(() => vi.advanceTimersByTime(EXIT_MS));
    expect(screen.queryByRole('status', { name: 'Loading Poise and Dew' })).toBeNull();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    first.unmount();

    // Returning from the background keeps the web layer (and this module) alive.
    render(<App services={signedIn()} />);
    await act(async () => {});
    expect(screen.queryByRole('status', { name: 'Loading Poise and Dew' })).toBeNull();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });
});
