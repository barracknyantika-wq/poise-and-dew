import { act, fireEvent, render, screen } from '@testing-library/react';
import App from '../../App';
import { markSplashShown } from '../../app/splash';
import { testServices } from '../../test/services';
import { HEADLINES, WELCOME_SLIDES } from '../scene';

const reducedMotion = vi.hoisted(() => ({ value: false }));
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, useReducedMotion: () => reducedMotion.value };
});

beforeEach(() => {
  markSplashShown();
  window.history.replaceState(null, '', '/');
  reducedMotion.value = false;
});

const openWelcome = async () => {
  render(<App services={testServices().services} />);
  const heading = await screen.findByRole('heading', { level: 1, name: HEADLINES.welcome });
  // Let React run Welcome's effects (the autoplay clock starts in one) before time moves.
  await act(async () => {});
  return heading;
};

describe('Welcome (photo)', () => {
  it('shows the portrait, wordmark, first slide and both ways in', async () => {
    await openWelcome();
    expect(screen.getByTestId('welcome-photo').querySelector('img')).toHaveAttribute('alt', '');
    expect(screen.getByText('Poise and Dew')).toBeInTheDocument();
    expect(screen.getByText('Your personal beauty planner')).toBeInTheDocument();
    expect(screen.getByText(WELCOME_SLIDES[0].body)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Get started' })).toBeInTheDocument();
    expect(screen.getByText('I already have an account')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  const dots = () => [...screen.getByTestId('welcome-dots').children];
  const photo = () => screen.getByTestId('welcome-photo');
  const swipe = (dx: number) => {
    fireEvent.pointerDown(photo(), { clientX: 200, clientY: 400 });
    fireEvent.pointerUp(photo(), { clientX: 200 + dx, clientY: 404 });
  };
  const wait = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });

  describe('autoplay', () => {
    beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('moves to the next slide every 5 seconds and loops back', async () => {
      await openWelcome();
      expect(dots()[0]).toHaveAttribute('data-state', 'active');
      expect(photo()).toHaveAttribute('data-running', 'true');
      await wait(2000);
      expect(dots()[0]).toHaveAttribute('data-state', 'active');
      await wait(3100);
      expect(screen.getByRole('heading', { name: 'Little rituals, kept' })).toBeInTheDocument();
      expect(dots()[0]).toHaveAttribute('data-state', 'done');
      expect(dots()[1]).toHaveAttribute('data-state', 'active');
      expect(dots()[2]).toHaveAttribute('data-state', 'upcoming');
      await wait(5100);
      expect(screen.getByRole('heading', { name: 'Swap what works' })).toBeInTheDocument();
      await wait(5100);
      expect(
        await screen.findByRole('heading', { level: 1, name: HEADLINES.welcome }),
      ).toBeInTheDocument();
    });

    it('swiping changes the slide both ways and restarts the clock', async () => {
      await openWelcome();
      await wait(4000);
      swipe(-120);
      expect(screen.getByRole('heading', { name: 'Little rituals, kept' })).toBeInTheDocument();
      await wait(4000);
      expect(dots()[1]).toHaveAttribute('data-active', 'true');
      swipe(120);
      expect(dots()[0]).toHaveAttribute('data-active', 'true');
      // A short drag is a tap, not a swipe.
      swipe(-20);
      expect(dots()[0]).toHaveAttribute('data-active', 'true');
    });

    it('pauses while the photo is pressed and resumes on release', async () => {
      await openWelcome();
      fireEvent.pointerDown(photo(), { clientX: 200, clientY: 400 });
      expect(photo()).not.toHaveAttribute('data-running');
      expect(dots()[0].querySelector('.welcome-fill')).toHaveStyle({
        animationPlayState: 'paused',
      });
      await wait(12_000);
      expect(dots()[0]).toHaveAttribute('data-active', 'true');
      fireEvent.pointerUp(photo(), { clientX: 200, clientY: 400 });
      expect(photo()).toHaveAttribute('data-running', 'true');
      await wait(5100);
      expect(dots()[1]).toHaveAttribute('data-active', 'true');
    });

    it('pauses while the app is in the background', async () => {
      await openWelcome();
      const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await wait(12_000);
      expect(dots()[0]).toHaveAttribute('data-active', 'true');
      hidden.mockReturnValue(false);
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await wait(5100);
      expect(dots()[1]).toHaveAttribute('data-active', 'true');
      hidden.mockRestore();
    });

    it('stops when Welcome is left', async () => {
      await openWelcome();
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
      await wait(6000);
      expect(screen.queryByTestId('welcome-photo')).not.toBeInTheDocument();
    });

    it('with reduced motion: no autoplay, static dots, no zoom, swipe still works', async () => {
      reducedMotion.value = true;
      await openWelcome();
      expect(screen.getByTestId('welcome-dots')).toHaveAttribute('data-mode', 'dots');
      expect(photo().querySelector('img')).not.toHaveClass('welcome-zoom');
      await wait(16_000);
      expect(dots()[0]).toHaveAttribute('data-active', 'true');
      swipe(-120);
      expect(dots()[1]).toHaveAttribute('data-active', 'true');
    });
  });

  it('has a progress bar of three segments and a slow zoom when motion is allowed', async () => {
    await openWelcome();
    expect(screen.getByTestId('welcome-dots')).toHaveAttribute('data-mode', 'bar');
    expect(dots()).toHaveLength(3);
    expect(dots()[0].querySelector('.welcome-fill')).not.toBeNull();
    expect(photo().querySelector('img')).toHaveClass('welcome-zoom');
    expect(photo().querySelectorAll('section[aria-roledescription="slide"]')).toHaveLength(1);
  });

  it('can be moved from the keyboard, and focus holds the autoplay', async () => {
    await openWelcome();
    const region = screen.getByRole('region', { name: 'About Poise and Dew' });
    expect(region).toHaveAttribute('tabindex', '0');
    fireEvent.focus(region);
    expect(photo()).not.toHaveAttribute('data-running');
    fireEvent.keyDown(region, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: 'Little rituals, kept' })).toBeInTheDocument();
    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    fireEvent.keyDown(region, { key: 'ArrowLeft' });
    expect(screen.getByRole('heading', { name: 'Swap what works' })).toBeInTheDocument();
  });

  it('Get started opens sign up, Sign in opens sign in', async () => {
    await openWelcome();
    fireEvent.click(screen.getByRole('button', { name: 'Get started' }));
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
  });

  it('Sign in opens the sign in form', async () => {
    await openWelcome();
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: HEADLINES.sign_in })).toBeInTheDocument();
  });
});
