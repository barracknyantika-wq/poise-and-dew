import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { calendarProps } from '../test/planner';
import { Calendar } from './Calendar';
import { AccountProvider } from '../account/AccountProvider';
import { createFakeAccountApi } from '../account/fakeApi';
import { Me, type MeProps } from './Me';
import { AuthProvider } from '../auth/AuthProvider';
import { DEMO_MEMBER } from '../auth/fakeApi';
import { AvatarProvider } from '../avatar/AvatarProvider';
import { testServices } from '../test/services';

// Tuesday 22 December 2026, 11:30 in Nairobi: the morning routine is done, the visit is upcoming.
const NOW = new Date('2026-12-22T11:30:00+03:00');

describe('Calendar (task 1.1b)', () => {
  it('names each day with its marks and marks today', () => {
    render(<Calendar {...calendarProps(NOW)} />);
    const today = screen.getByRole('gridcell', { name: /22 December, today: visit and routine/ });
    expect(today).toHaveAttribute('aria-current', 'date');
    expect(today).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('gridcell', { name: '28 December: visit and routine' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('gridcell', { name: '23 December: routine' })).toBeInTheDocument();
  });

  it('shows the agenda with Upcoming and Done from the clock, and visit actions', () => {
    render(<Calendar {...calendarProps(NOW)} />);
    const agenda = screen.getAllByRole('article');
    const visit = agenda.find((a) => within(a).queryByText('Hydrafacial'))!;
    expect(within(visit).getByText('Upcoming')).toBeInTheDocument();
    expect(within(visit).getByRole('button', { name: 'Directions' })).toBeInTheDocument();
    expect(within(visit).getByRole('button', { name: 'Reschedule' })).toBeInTheDocument();
    const morning = agenda.find((a) => within(a).queryByText('Morning routine'))!;
    expect(within(morning).getByText('Done')).toBeInTheDocument();
    // Her gel manicure was 18 days ago and nails usually come round every 21 days.
    const rebook = screen.getByRole('complementary', { name: 'Rebook soon' });
    expect(rebook).toHaveTextContent('Due in 3 days');
    expect(rebook).toHaveTextContent('Gel manicure');
    expect(rebook).toHaveTextContent(
      'Lacquer Lounge. Last visit 4 December. You usually go every 3 weeks.',
    );
  });

  it('selects another day and changes month', () => {
    render(<Calendar {...calendarProps(NOW)} />);
    fireEvent.click(screen.getByRole('gridcell', { name: /^28 December/ }));
    expect(screen.getByRole('gridcell', { name: /^28 December/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'Silk press and trim' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('January 2027');
  });
});

describe('Me (task 1.10)', () => {
  const NOW = new Date('2027-01-10T10:00:00+03:00');

  function renderMe(account = createFakeAccountApi(), props: Partial<MeProps> = {}) {
    const handlers = {
      onOpenMembership: vi.fn(),
      onEditAnswers: vi.fn(),
      onOpenAccount: vi.fn(),
      onOpenReminders: vi.fn(),
      onOpenHelp: vi.fn(),
      onOpenTerms: vi.fn(),
      onOpenPrivacyPolicy: vi.fn(),
      onLogOut: vi.fn(),
    };
    const t = testServices({ signedInAs: DEMO_MEMBER });
    render(
      <AuthProvider api={t.api} store={t.store}>
        <AvatarProvider api={t.avatar}>
          <AccountProvider api={account}>
            <Me
              {...handlers}
              name="Wanjiru"
              email="wanjiru@example.test"
              now={NOW}
              stats={{ streak: 12, visitsKept: 3, stepsDone: 48 }}
              {...props}
            />
          </AccountProvider>
        </AvatarProvider>
      </AuthProvider>,
    );
    return handlers;
  }

  it('shows the monogram hero, her plan card with days used, and three stats', async () => {
    renderMe();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Me');
    expect(screen.getByRole('heading', { level: 2, name: /Wanjiru/ })).toBeInTheDocument();
    expect(screen.getByText('wanjiru@example.test')).toBeInTheDocument();
    // Task 1.11: the monogram is now the button to add a photo, with a camera badge.
    expect(screen.getByRole('button', { name: 'Add a profile photo' })).toBeInTheDocument();

    const card = await screen.findByRole('region', { name: 'Your plan' });
    expect(await within(card).findByText('Member')).toBeInTheDocument();
    expect(within(card).getByTestId('plan-status')).toHaveTextContent('Active');
    expect(within(card).getByText('22 January')).toBeInTheDocument();
    const bar = within(card).getByRole('progressbar', { name: 'Days used this period' });
    expect(bar).toHaveAttribute('aria-valuenow', '20');
    expect(bar).toHaveAttribute('aria-valuemax', '31');
    expect(within(card).getByText('11 days left')).toBeInTheDocument();

    for (const value of ['12', '3', '48']) {
      expect(screen.getByText(value, { selector: '.sr-only' })).toBeInTheDocument();
    }
    for (const label of ['day streak', 'visits kept', 'steps done']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('shows Essential with no bar when she never paid', async () => {
    renderMe(createFakeAccountApi({ subscription: null }));
    const card = await screen.findByRole('region', { name: 'Your plan' });
    await waitFor(() =>
      expect(within(card).getByTestId('plan-status')).toHaveTextContent('Free plan'),
    );
    expect(within(card).getByText('Essential')).toBeInTheDocument();
    expect(within(card).queryByRole('progressbar')).toBeNull();
  });

  it('opens Membership, the survey and every settings row; Language is information only', async () => {
    const h = renderMe();
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    expect(h.onOpenMembership).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(h.onEditAnswers).toHaveBeenCalled();
    const rows: [string, keyof typeof h][] = [
      ['Account and privacy', 'onOpenAccount'],
      ['Reminders and quiet hours', 'onOpenReminders'],
      ['Help', 'onOpenHelp'],
      ['Terms of Use', 'onOpenTerms'],
      ['Privacy Policy', 'onOpenPrivacyPolicy'],
      ['Log out', 'onLogOut'],
    ];
    for (const [label, handler] of rows) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }));
      expect(h[handler]).toHaveBeenCalled();
    }
    expect(screen.getByRole('button', { name: /^Membership/ })).toBeInTheDocument();
    expect(screen.getByText('Language')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Language/ })).toBeNull();
    // The dead rows are gone.
    for (const gone of ['Payment history', 'Quiet hours', 'Notifications']) {
      expect(screen.queryByText(gone)).toBeNull();
    }
    expect(screen.getByText(/version 0\.1\.0/)).toBeInTheDocument();
  });
});
