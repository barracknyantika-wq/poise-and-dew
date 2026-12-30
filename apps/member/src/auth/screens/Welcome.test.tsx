import { fireEvent, render, screen } from '@testing-library/react';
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
  return screen.findByRole('heading', { level: 1, name: HEADLINES.welcome });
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
  const swipeTo = (slide: number) => {
    const track = screen.getByRole('region', { name: 'About Poise and Dew' });
    Object.defineProperty(track, 'clientWidth', { value: 390, configurable: true });
    track.scrollLeft = 390 * slide;
    fireEvent.scroll(track);
  };

  it('has three slides, and the page dots follow a swipe', async () => {
    await openWelcome();
    expect(
      screen.getByTestId('welcome-photo').querySelectorAll('section[aria-roledescription="slide"]'),
    ).toHaveLength(3);
    expect(dots()).toHaveLength(3);
    expect(dots()[0]).toHaveAttribute('data-active', 'true');

    swipeTo(1);
    expect(dots()[1]).toHaveAttribute('data-active', 'true');
    expect(dots()[0]).not.toHaveAttribute('data-active');
    expect(screen.getByRole('heading', { name: 'Little rituals, kept' })).toBeInTheDocument();

    swipeTo(2);
    expect(dots()[2]).toHaveAttribute('data-active', 'true');
    expect(screen.getByRole('heading', { name: 'Swap what works' })).toBeInTheDocument();
    expect(screen.getByText(/Talk with women who share your skin/)).toBeInTheDocument();
  });

  it('can be scrolled from the keyboard', async () => {
    await openWelcome();
    expect(screen.getByRole('region', { name: 'About Poise and Dew' })).toHaveAttribute(
      'tabindex',
      '0',
    );
  });

  it('keeps the photo still and the dots instant when motion is reduced', async () => {
    reducedMotion.value = true;
    await openWelcome();
    const img = screen.getByTestId('welcome-photo').querySelector('img')!;
    expect(img.style.transform).not.toMatch(/scale/);
    expect(dots()[0]).toHaveClass('motion-reduce:transition-none');
  });

  it('lets the photo drift in when motion is allowed', async () => {
    await openWelcome();
    const img = screen.getByTestId('welcome-photo').querySelector('img')!;
    expect(img.style.transform).toMatch(/scale/);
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
