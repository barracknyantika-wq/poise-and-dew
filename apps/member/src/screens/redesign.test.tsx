import { fireEvent, render, screen, within } from '@testing-library/react';
import { Calendar } from './Calendar';
import { Me } from './Me';

// Tuesday 22 December 2026, 11:30 in Nairobi: the morning routine is done, the visit is upcoming.
const NOW = new Date('2026-12-22T11:30:00+03:00');

describe('Calendar (task 1.1b)', () => {
  it('names each day with its marks and marks today', () => {
    render(<Calendar now={NOW} />);
    const today = screen.getByRole('gridcell', { name: /22 December, today: visit and routine/ });
    expect(today).toHaveAttribute('aria-current', 'date');
    expect(today).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('gridcell', { name: '26 December: me time and routine' }),
    ).toBeInTheDocument();
  });

  it('shows the agenda with Upcoming and Done from the clock, and visit actions', () => {
    render(<Calendar now={NOW} />);
    const agenda = screen.getAllByRole('article');
    const visit = agenda.find((a) => within(a).queryByText('Hydrafacial'))!;
    expect(within(visit).getByText('Upcoming')).toBeInTheDocument();
    expect(within(visit).getByRole('button', { name: 'Directions' })).toBeInTheDocument();
    expect(within(visit).getByRole('button', { name: 'Reschedule' })).toBeInTheDocument();
    const morning = agenda.find((a) => within(a).queryByText('Morning routine'))!;
    expect(within(morning).getByText('Done')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Rebook soon' })).toBeInTheDocument();
  });

  it('selects another day and changes month', () => {
    render(<Calendar now={NOW} />);
    fireEvent.click(screen.getByRole('gridcell', { name: /^26 December/ }));
    expect(screen.getByRole('gridcell', { name: /^26 December/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'Me time' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('January 2027');
  });
});

describe('Me (task 1.1b)', () => {
  it('shows the hero, membership card, stats, profile, settings and version', () => {
    const onOpenMembership = vi.fn();
    const onEditAnswers = vi.fn();
    render(<Me onOpenMembership={onOpenMembership} onEditAnswers={onEditAnswers} />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Me');
    expect(screen.getByTestId('page-header')).toHaveTextContent('Member');
    expect(screen.getByRole('heading', { level: 2, name: /Amara/ })).toBeInTheDocument();
    // Stat counters expose the final value to screen readers immediately.
    expect(screen.getByText('12', { selector: '.sr-only' })).toBeInTheDocument();
    expect(screen.getByText('48', { selector: '.sr-only' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    expect(onOpenMembership).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(onEditAnswers).toHaveBeenCalled();

    const notifications = screen.getByRole('switch', { name: 'Notifications' });
    expect(notifications).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(notifications);
    expect(notifications).toHaveAttribute('aria-checked', 'false');

    for (const label of [
      'Payment history',
      'Quiet hours',
      'Privacy and consent',
      'Help and support',
      'Log out',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText(/Version 0\.1\.0/)).toBeInTheDocument();
  });
});
