import { render, screen, waitFor } from '@testing-library/react';
import App from '../App';
import { signedIn } from '../test/services';
import { markSplashShown } from './splash';

const keyboard = vi.hoisted(() => ({ open: false }));
vi.mock('../auth/useKeyboardOpen', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/useKeyboardOpen')>()),
  useKeyboardOpen: () => keyboard.open,
}));

beforeEach(() => {
  markSplashShown();
  keyboard.open = false;
});

describe('floating nav hiding', () => {
  it('shows the bar on a tab screen', async () => {
    render(<App services={signedIn()} />);
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(nav).toHaveAttribute('data-hidden', 'false');
  });

  it('hides the bar while the keyboard is open', async () => {
    keyboard.open = true;
    render(<App services={signedIn()} />);
    await screen.findByRole('tab', { name: 'Routine' });
    await waitFor(() =>
      expect(document.querySelector('nav')).toHaveAttribute('data-hidden', 'true'),
    );
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });
});
