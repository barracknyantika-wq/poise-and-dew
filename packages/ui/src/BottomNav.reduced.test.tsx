import { render, screen } from '@testing-library/react';
import { BottomNav } from './BottomNav';

vi.mock('./motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./motion')>()),
  useReducedMotionSafe: () => true,
}));

describe('floating BottomNav with reduced motion', () => {
  it('changes the active tab instantly: no shared slide, no lift', () => {
    render(
      <BottomNav
        active="me"
        onSelect={() => undefined}
        items={[
          { id: 'today', label: 'Today', icon: () => null },
          { id: 'me', label: 'Me', icon: () => null },
        ]}
      />,
    );
    const me = screen.getByRole('button', { name: 'Me' });
    expect(me).toHaveAttribute('aria-current', 'page');
    expect(me.querySelector('[data-testid="nav-pill"]')).not.toBeNull();
    expect(me.querySelector('[data-lift="true"]')).toBeNull();
    expect(me.querySelector('[data-lift="false"]')).not.toBeNull();
  });
});
