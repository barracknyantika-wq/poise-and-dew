import { fireEvent, render, screen } from '@testing-library/react';
import { BottomNav, NAV_CLEARANCE } from './BottomNav';

const ITEMS = [
  { id: 'today', label: 'Today', icon: () => <svg data-testid="icon-today" /> },
  { id: 'calendar', label: 'Calendar', icon: () => null },
  { id: 'routines', label: 'Routines', icon: () => null },
  { id: 'lounge', label: 'Lounge', icon: () => null },
  { id: 'me', label: 'Me', icon: () => null },
] as const;

function renderNav(props: { active?: (typeof ITEMS)[number]['id']; hidden?: boolean } = {}) {
  const onSelect = vi.fn();
  render(
    <BottomNav
      items={[...ITEMS]}
      active={props.active ?? 'today'}
      onSelect={onSelect}
      hidden={props.hidden}
    />,
  );
  return onSelect;
}

describe('floating BottomNav', () => {
  it('renders five labelled tabs in a navigation landmark', () => {
    renderNav();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(nav.className).toMatch(/nav-float/);
    expect(nav.className).toMatch(/rounded-\[34px\]/);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Today',
      'Calendar',
      'Routines',
      'Lounge',
      'Me',
    ]);
  });

  it('marks only the active tab, with the burgundy pill and the lift', () => {
    const onSelect = renderNav({ active: 'lounge' });
    const lounge = screen.getByRole('button', { name: 'Lounge' });
    expect(lounge).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Today' })).not.toHaveAttribute('aria-current');
    expect(screen.getAllByTestId('nav-pill')).toHaveLength(1);
    expect(lounge.querySelector('[data-testid="nav-pill"]')).not.toBeNull();
    expect(lounge.querySelector('[data-lift="true"]')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Me' }));
    expect(onSelect).toHaveBeenCalledWith('me');
    // Tapping the active tab still reports it (for example back to Today from Reminders).
    fireEvent.click(lounge);
    expect(onSelect).toHaveBeenCalledWith('lounge');
  });

  it('hides from screen readers and taps when hidden', () => {
    renderNav({ hidden: true });
    const nav = document.querySelector('nav')!;
    expect(nav).toHaveAttribute('aria-hidden', 'true');
    expect(nav).toHaveAttribute('inert');
    expect(nav).toHaveAttribute('data-hidden', 'true');
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });

  it('every tab is at least 48 px tall', () => {
    renderNav();
    for (const b of screen.getAllByRole('button')) expect(b.className).toMatch(/min-h-12/);
  });

  it('exports one shared clearance value for page padding', () => {
    expect(NAV_CLEARANCE).toBe('var(--nav-clearance)');
  });
});
