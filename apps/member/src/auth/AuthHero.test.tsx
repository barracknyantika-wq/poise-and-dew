import { render, screen } from '@testing-library/react';
import { AuthHero } from './AuthHero';

const reducedMotion = vi.hoisted(() => ({ value: false }));
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, useReducedMotion: () => reducedMotion.value };
});

afterEach(() => {
  reducedMotion.value = false;
});

describe('AuthHero', () => {
  it('shows the wordmark and the headline over the photo', () => {
    render(<AuthHero headline="Welcome back" />);
    expect(screen.getByText('Poise and Dew')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByTestId('auth-hero').querySelector('[data-drift]')).not.toBeNull();
  });

  it('keeps the photo still with reduced motion', () => {
    reducedMotion.value = true;
    render(<AuthHero headline="Welcome back" />);
    expect(screen.getByTestId('auth-hero').querySelector('[data-drift]')).toBeNull();
  });

  it('shrinks to a wordmark strip while the keyboard is open', () => {
    render(<AuthHero headline="Welcome back" compact />);
    expect(screen.getByTestId('auth-hero')).toHaveAttribute('data-compact', 'true');
    expect(screen.getByText('Poise and Dew')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Welcome back' })).toBeNull();
  });

  it('does not play a video on data saver', () => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: true },
    });
    const { container } = render(<AuthHero headline="Welcome back" video="/bloom.mp4" />);
    expect(container.querySelector('video')).toBeNull();
    Object.defineProperty(navigator, 'connection', { configurable: true, value: undefined });
    const again = render(<AuthHero headline="Welcome back" video="/bloom.mp4" />);
    expect(again.container.querySelector('video')).toHaveAttribute('poster');
  });
});
