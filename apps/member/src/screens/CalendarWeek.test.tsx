import type { Visit } from '@poise/shared';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { calendarProps } from '../test/planner';
import { Calendar } from './Calendar';
import { swipeDirection } from './swipe';

// Tuesday 22 December 2026, 11:30 in Nairobi. That week runs Monday 21 to Sunday 27.
const NOW = new Date('2026-12-22T11:30:00+03:00');

const header = () => screen.getByTestId('page-header');
const strip = () => screen.getByTestId('week-strip');
const day = (name: RegExp) => within(strip()).getByRole('button', { name });

function fillVisit(sheet: HTMLElement, service = 'Gel refill') {
  fireEvent.change(within(sheet).getByLabelText('Service'), { target: { value: service } });
  fireEvent.change(within(sheet).getByLabelText('Time'), { target: { value: '15:00' } });
}

function swipe(fromX: number, toX: number) {
  fireEvent.pointerDown(strip(), { clientX: fromX });
  fireEvent.pointerUp(strip(), { clientX: toX });
}

describe('Calendar Month and Week (task 1.12)', () => {
  it('opens on Month as before and switches to the week of the selected day', () => {
    render(<Calendar {...calendarProps(NOW)} />);
    expect(screen.getByRole('tab', { name: 'Month' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('grid', { name: 'December 2026' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Week' }));
    expect(screen.queryByRole('grid')).toBeNull();
    expect(header()).toHaveTextContent('Week of 21 December');
    expect(day(/^Tuesday 22 December, today/)).toHaveAttribute('aria-pressed', 'true');
    // The visit on the 22nd shows as a card; the routines stay on Routines.
    const cards = screen.getAllByTestId('week-card');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveTextContent('Hydrafacial');
    expect(cards[0]).toHaveTextContent('2:30PM');
    expect(cards[0]).toHaveTextContent('Serein Skin Studio');

    fireEvent.click(screen.getByRole('tab', { name: 'Month' }));
    expect(screen.getByRole('grid', { name: 'December 2026' })).toBeInTheDocument();
  });

  it('swipes to the next and previous week; a small move does nothing', () => {
    render(<Calendar {...calendarProps(NOW)} initialMode="week" />);
    swipe(200, 170);
    expect(header()).toHaveTextContent('Week of 21 December');

    swipe(300, 100);
    expect(header()).toHaveTextContent('Week of 28 December');
    expect(day(/^Tuesday 29 December/)).toHaveAttribute('aria-pressed', 'true');

    swipe(100, 300);
    swipe(100, 300);
    expect(header()).toHaveTextContent('Week of 14 December');
  });

  it('shows Today away from this week and it brings her back', () => {
    render(<Calendar {...calendarProps(NOW)} initialMode="week" />);
    expect(screen.queryByRole('button', { name: 'Today' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next week' }));
    expect(header()).toHaveTextContent('Week of 4 January');
    expect(header()).toHaveTextContent('January 2027');

    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(header()).toHaveTextContent('Week of 21 December');
    expect(day(/^Tuesday 22 December, today/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Today' })).toBeNull();
  });

  it('an empty day offers Add a visit with the date filled in', async () => {
    render(<Calendar {...calendarProps(NOW)} initialMode="week" />);
    fireEvent.click(day(/^Wednesday 23 December/));
    const empty = screen.getByTestId('week-empty');
    expect(empty).toHaveTextContent('Nothing planned for this day.');
    fireEvent.click(within(empty).getByRole('button', { name: 'Add a visit' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add a visit' });
    expect(within(sheet).getByLabelText('Date')).toHaveValue('2026-12-23');
    fillVisit(sheet);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Save visit' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the Essential limit of 4 visits a month with the server wording', async () => {
    // December already holds 4 sample visits.
    render(<Calendar {...calendarProps(NOW)} initialMode="week" maxVisits={4} />);
    fireEvent.click(day(/^Wednesday 23 December/));
    fireEvent.click(
      within(screen.getByTestId('week-empty')).getByRole('button', { name: 'Add a visit' }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'Add a visit' });
    fillVisit(sheet);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save visit' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent(
      'Your plan allows 4 visits a month. Upgrade for more.',
    );

    // January has none yet, so the same plan can add one there.
    fireEvent.change(within(sheet).getByLabelText('Date'), { target: { value: '2027-01-05' } });
    expect(within(sheet).queryByRole('alert')).toBeNull();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save visit' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('Month keeps its Add a visit with an empty date', async () => {
    render(<Calendar {...calendarProps(NOW)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a visit' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add a visit' });
    expect(within(sheet).getByLabelText('Date')).toHaveValue('');
  });
});

describe('Calendar visits on real data (task 1.13)', () => {
  function Harness({ maxVisits = null as number | null, serverSays = null as string | null }) {
    const base = calendarProps(NOW);
    const [visits, setVisits] = useState<Visit[]>(base.visits);
    return (
      <Calendar
        {...base}
        visits={visits}
        initialMode="week"
        maxVisits={maxVisits}
        onSaveVisit={async (v) => {
          if (serverSays) return serverSays;
          saved.push(v);
          setVisits((c) => [...c.filter((x) => x.id !== v.id), v]);
          return null;
        }}
        onDeleteVisit={(id) => setVisits((c) => c.filter((x) => x.id !== id))}
      />
    );
  }
  let saved: Visit[] = [];
  beforeEach(() => {
    saved = [];
  });

  it('adds a visit with venue, area, notes and reminder choices, stored in UTC', async () => {
    render(<Harness />);
    fireEvent.click(day(/^Wednesday 23 December/));
    fireEvent.click(
      within(screen.getByTestId('week-empty')).getByRole('button', { name: 'Add a visit' }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'Add a visit' });
    fillVisit(sheet, 'Gel refill');
    fireEvent.change(within(sheet).getByLabelText('Venue name'), {
      target: { value: 'Lacquer Lounge' },
    });
    fireEvent.change(within(sheet).getByLabelText('Area'), { target: { value: 'Kilimani' } });
    fireEvent.change(within(sheet).getByLabelText('Notes'), { target: { value: 'Nude shade' } });
    fireEvent.click(within(sheet).getByRole('button', { name: '1 hour before' }));
    await act(async () =>
      fireEvent.click(within(sheet).getByRole('button', { name: 'Save visit' })),
    );
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      service: 'Gel refill',
      venueName: 'Lacquer Lounge',
      venueArea: 'Kilimani',
      notes: 'Nude shade',
      status: 'scheduled',
      // 15:00 in Nairobi is 12:00 UTC.
      startsAt: '2026-12-23T12:00:00.000Z',
      reminderOffsets: [1440],
    });
    const card = await screen.findByTestId('week-card');
    expect(card).toHaveTextContent('Gel refill');
    expect(card).toHaveTextContent('Lacquer Lounge, Kilimani');
  });

  it('opens a visit to edit it, and deletes it', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Hydrafacial' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit visit' });
    expect(within(sheet).getByLabelText('Service')).toHaveValue('Hydrafacial');
    expect(within(sheet).getByLabelText('Time')).toHaveValue('14:30');
    fireEvent.change(within(sheet).getByLabelText('Time'), { target: { value: '16:00' } });
    await act(async () =>
      fireEvent.click(within(sheet).getByRole('button', { name: 'Save visit' })),
    );
    expect(saved[0]).toMatchObject({ id: 'v0', startsAt: '2026-12-22T13:00:00.000Z' });
    expect(await screen.findByTestId('week-card')).toHaveTextContent('4:00PM');

    fireEvent.click(screen.getByRole('button', { name: 'Edit Hydrafacial' }));
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Edit visit' })).getByRole('button', {
        name: 'Delete visit',
      }),
    );
    await waitFor(() => expect(screen.queryByTestId('week-card')).toBeNull());
    expect(screen.getByTestId('week-empty')).toBeInTheDocument();
  });

  it('shows the server refusal in its own words and keeps the sheet open', async () => {
    render(<Harness serverSays="Your plan allows 4 visits a month. Upgrade for more." />);
    fireEvent.click(day(/^Wednesday 23 December/));
    fireEvent.click(
      within(screen.getByTestId('week-empty')).getByRole('button', { name: 'Add a visit' }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'Add a visit' });
    fillVisit(sheet);
    await act(async () =>
      fireEvent.click(within(sheet).getByRole('button', { name: 'Save visit' })),
    );
    expect(within(sheet).getByRole('alert')).toHaveTextContent(
      'Your plan allows 4 visits a month. Upgrade for more.',
    );
  });

  it('asks for the service, then the date and time', async () => {
    render(<Calendar {...calendarProps(NOW)} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a visit' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add a visit' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save visit' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Add the service.');
    fireEvent.change(within(sheet).getByLabelText('Service'), { target: { value: 'Pedicure' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save visit' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Choose a date and time.');
  });

  it('loading, empty and error states', () => {
    const retry = vi.fn();
    const { rerender } = render(<Calendar {...calendarProps(NOW)} status="loading" />);
    expect(screen.getByRole('status', { name: 'Loading your calendar' })).toBeInTheDocument();
    rerender(<Calendar {...calendarProps(NOW)} status="error" onRetry={retry} />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledOnce();
    rerender(<Calendar now={NOW} visits={[]} steps={[]} />);
    expect(screen.getByText('Nothing planned yet')).toBeInTheDocument();
    expect(screen.getByTestId('page-header')).toHaveTextContent('No visits this month');
    expect(screen.queryByRole('complementary', { name: 'Rebook soon' })).toBeNull();
  });
});

describe('swipeDirection', () => {
  it('needs 60 px or a quick flick', () => {
    expect(swipeDirection(-61)).toBe(1);
    expect(swipeDirection(61)).toBe(-1);
    expect(swipeDirection(-30)).toBe(0);
    expect(swipeDirection(-10, -600)).toBe(1);
    expect(swipeDirection(10, 600)).toBe(-1);
  });
});
