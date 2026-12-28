import { render, screen } from '@testing-library/react';
import { clampFill } from './drop-shape';
import { DewdropProgress } from './DewdropProgress';

const reducedMotion = vi.hoisted(() => ({ value: false }));
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, useReducedMotion: () => reducedMotion.value };
});

describe('clampFill', () => {
  it('clamps into 0..1 and treats NaN as empty', () => {
    expect(clampFill(-1)).toBe(0);
    expect(clampFill(0.75)).toBe(0.75);
    expect(clampFill(3)).toBe(1);
    expect(clampFill(Number.NaN)).toBe(0);
  });
});

describe('DewdropProgress', () => {
  afterEach(() => {
    reducedMotion.value = false;
  });

  it('is a labelled progressbar with a percentage value', () => {
    render(<DewdropProgress fill={0.75} label="3 of 4 steps done" />);
    const bar = screen.getByRole('progressbar', { name: '3 of 4 steps done' });
    expect(bar).toHaveAttribute('aria-valuenow', '75');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
  });

  it('clamps out-of-range fills', () => {
    render(<DewdropProgress fill={2} label="done" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
  });

  it('animates the wave only when motion is allowed', () => {
    const { container, rerender } = render(<DewdropProgress fill={0.5} label="half" />);
    // The wave classes are motion-safe: Tailwind drops them under reduced motion.
    expect(container.querySelector('.motion-safe\\:animate-wave')).not.toBeNull();

    reducedMotion.value = true;
    rerender(<DewdropProgress fill={1} label="full" />);
    // No ripple ring or droplets are rendered under reduced motion.
    expect(container.querySelector('.border-burgundy\\/35')).toBeNull();
  });
});
