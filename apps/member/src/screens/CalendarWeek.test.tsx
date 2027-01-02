import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Calendar } from './Calendar';
import { swipeDirection } from './swipe';

// Tuesday 22 December 2026, 11:30 in Nairobi. That week runs Monday 21 to Sunday 27.
const NOW = new Date('2026-12-22T11:30:00+03:00');

const header = () => screen.getByTestId('page-header');
const strip = () => screen.getByTestId('week-strip');
const day = (name: RegExp) => within(strip()).getByRole('button', { name });

function swipe(fromX: number, toX: number) {
  fireEvent.pointerDown(strip(), { clientX: fromX });
  fireEvent.pointerUp(strip(), { clientX: toX });
}

describe('Calendar Month and Week (task 1.12)', () => {
  it('opens on Month as before and switches to the week of the selected day', () => {
    render(<Calendar now={NOW} />);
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
    render(<Calendar now={NOW} initialMode="week" />);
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
    render(<Calendar now={NOW} initialMode="week" />);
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
    render(<Calendar now={NOW} initialMode="week" />);
    fireEvent.click(day(/^Wednesday 23 December/));
    const empty = screen.getByTestId('week-empty');
    expect(empty).toHaveTextContent('Nothing planned for this day.');
    fireEvent.click(within(empty).getByRole('button', { name: 'Add a visit' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add a visit' });
    expect(within(sheet).getByLabelText('Date')).toHaveValue('2026-12-23');

    fireEvent.click(within(sheet).getByRole('button', { name: 'Save visit' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the Essential limit of 4 visits a month with the server wording', async () => {
    // December already holds 4 sample visits.
    render(<Calendar now={NOW} initialMode="week" maxVisits={4} />);
    fireEvent.click(day(/^Wednesday 23 December/));
    fireEvent.click(
      within(screen.getByTestId('week-empty')).getByRole('button', { name: 'Add a visit' }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'Add a visit' });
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
    render(<Calendar now={NOW} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add a visit' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add a visit' });
    expect(within(sheet).getByLabelText('Date')).toHaveValue('');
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
