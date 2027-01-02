import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import { signedIn } from '../test/services';
import { markSplashShown } from './splash';

// These tests cover the app after the cold-start loading screen (see LoadingScreen.test.tsx).
beforeEach(() => markSplashShown());

/** Today opens on Overview; the checklist lives in the Routine tab (task 1.7). */
const openRoutineTab = async () =>
  fireEvent.click(await screen.findByRole('tab', { name: 'Routine' }));

describe('member app shell (task 1.1)', () => {
  it('opens on Today with the five tab navigation', async () => {
    render(<App services={signedIn()} />);
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    for (const label of ['Today', 'Calendar', 'Routines', 'Lounge', 'Me']) {
      expect(within(nav).getByRole('button', { name: label })).toBeInTheDocument();
    }
    expect(within(nav).getByRole('button', { name: 'Today' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('ticking the last step fills the drop and updates the count', async () => {
    render(<App services={signedIn()} />);
    await openRoutineTab();
    const drop = await screen.findByRole('progressbar', { name: '3 of 4 steps done' });
    expect(drop).toHaveAttribute('aria-valuenow', '75');
    expect(screen.getByText(/One more fills your drop/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox', { name: 'SPF 30+' }));

    expect(screen.getByRole('progressbar', { name: '4 of 4 steps done' })).toHaveAttribute(
      'aria-valuenow',
      '100',
    );
    expect(screen.getByText(/Your drop is full/)).toBeInTheDocument();
    // The ticked row stays in the list, marked done.
    expect(screen.getByRole('checkbox', { name: 'SPF 30+' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('moves between tabs and keeps ticks shared with Routines', async () => {
    render(<App services={signedIn()} />);
    await openRoutineTab();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'SPF 30+' }));

    const nav = screen.getByRole('navigation', { name: 'Main' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Routines' }));

    expect(await screen.findByRole('heading', { name: 'Routines' })).toBeInTheDocument();
    expect(within(nav).getByRole('button', { name: 'Routines' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByTestId('ring-card')).toHaveAccessibleName(/^4 of \d+ done/);
    expect(screen.getByRole('checkbox', { name: 'SPF 30+' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('opens Membership from Me with no payment fields', async () => {
    render(<App services={signedIn()} />);
    fireEvent.click(
      within(await screen.findByRole('navigation', { name: 'Main' })).getByRole('button', {
        name: 'Me',
      }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Manage' }));

    expect(await screen.findByRole('heading', { name: 'Membership' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Member' })).toHaveAttribute('aria-selected', 'true');
    // Payment happens through Paystack, never in this screen.
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByLabelText(/card number|cvc|expiry/i)).toBeNull();
  });
});

describe('Lounge tab and reminders bell (task 1.6)', () => {
  it('orders the tabs Today, Calendar, Routines, Lounge, Me', async () => {
    render(<App services={signedIn()} />);
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const labels = within(nav)
      .getAllByRole('button')
      .map((b) => b.textContent?.trim());
    expect(labels).toEqual(['Today', 'Calendar', 'Routines', 'Lounge', 'Me']);
    expect(within(nav).queryByRole('button', { name: 'Reminders' })).toBeNull();
  });

  it('opens Reminders from the bell on Today and comes back', async () => {
    // The design's Tuesday morning: the 1:30 pm reminder for the 2:30 Hydrafacial is still to come.
    window.history.replaceState(null, '', '/?now=2026-12-22T11:30:00%2B03:00');
    render(<App services={signedIn()} />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Reminders, something is due today' }),
    );
    expect(await screen.findByRole('heading', { name: 'Reminders' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('button', { name: 'Today' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getAllByText('Hydrafacial')[0]!.nextSibling).toHaveTextContent(
      'Today, 1 hour before',
    );
    expect(screen.getAllByText('Cleansing balm')[0]!.nextSibling).toHaveTextContent(
      'Today, 9:00 PM',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back to Today' }));
    expect(await screen.findByRole('region', { name: 'Your glow score' })).toBeInTheDocument();
    window.history.replaceState(null, '', '/');
  });

  it('opens the Lounge tab', async () => {
    render(<App services={signedIn()} />);
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Lounge' }));
    expect(await screen.findByRole('heading', { name: /Community Lounge/ })).toBeInTheDocument();
  });
});
