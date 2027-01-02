import { EMPTY_SNAPSHOT, glowScore, surveyCoverage, type PlannerSnapshot } from '@poise/shared';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { glowInputFrom } from '../planner/derive';
import { sampleSnapshot } from '../planner/fakeApi';
import { Today, type TodayProps } from './Today';

// The design's Tuesday, 3 hours before the visit.
const NOW = new Date('2026-12-22T11:30:00+03:00');
const TODAY = '2026-12-22';
const SNAP = sampleSnapshot(NOW);

function renderToday(props: Partial<TodayProps> = {}) {
  const handlers = {
    onToggle: vi.fn(),
    onOpenCalendar: vi.fn(),
    onOpenEvening: vi.fn(),
    onOpenReminders: vi.fn(),
    onAddProduct: vi.fn(),
    onDismissProduct: vi.fn(),
    onPicks: vi.fn(),
  };
  const view = render(
    <Today
      now={NOW}
      snapshot={SNAP}
      memberId="amara"
      initialTab="overview"
      {...handlers}
      {...props}
    />,
  );
  return { ...handlers, ...view };
}

const glowOf = (snap: PlannerSnapshot, survey: Parameters<typeof surveyCoverage>[0]) =>
  glowScore(
    glowInputFrom(
      snap.steps,
      snap.completions,
      snap.visits,
      snap.timezone,
      NOW,
      surveyCoverage(survey),
    ),
    TODAY,
  );

describe('Today header', () => {
  it('greets her by name with her photo', () => {
    renderToday({ photo: '/avatar.webp' });
    const heading = screen.getByRole('heading', { level: 1 });
    // A small "Good morning," line over her first name in Cormorant.
    expect(heading.children[0]).toHaveTextContent(/^Good morning,$/);
    expect(heading.children[1]).toHaveTextContent(/^Amara$/);
    expect(heading.children[1]).toHaveClass('type-headline', 'text-[30px]', 'truncate');
    const avatar = screen.getByTestId('today-avatar');
    expect(avatar).toHaveClass('h-10', 'w-10');
    expect(avatar.querySelector('img')).toHaveAttribute('src', '/avatar.webp');
  });

  it('keeps the build 103 header: no date line and no PageHeader', () => {
    renderToday();
    expect(screen.queryByTestId('page-header')).toBeNull();
    expect(screen.queryByText(/22 December/)).toBeNull();
  });

  it('follows the time of day', () => {
    renderToday({ now: new Date('2026-12-22T19:30:00+03:00') });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Good evening,Amara');
  });

  it('shows her initial on soft rose when she has no photo', () => {
    renderToday({ photo: null, name: 'Wanjiru' });
    const avatar = screen.getByTestId('today-avatar');
    expect(avatar.querySelector('img')).toBeNull();
    expect(avatar).toHaveTextContent('W');
    expect(avatar).toHaveClass('bg-pale-rose');
  });

  it('marks the bell when something is due', () => {
    const { onOpenReminders } = renderToday({ reminderDue: true });
    fireEvent.click(screen.getByRole('button', { name: 'Reminders, something is due today' }));
    expect(onOpenReminders).toHaveBeenCalled();
    expect(screen.getByTestId('reminder-dot')).toBeInTheDocument();
  });

  it('opens Me from the avatar', () => {
    const onOpenMe = vi.fn();
    renderToday({ onOpenMe });
    fireEvent.click(screen.getByRole('button', { name: 'Open Me' }));
    expect(onOpenMe).toHaveBeenCalled();
  });
});

describe('Glow score card', () => {
  it('shows the score and the six parts from the engine', () => {
    renderToday();
    const expected = glowOf(SNAP, {
      skinType: 'combination',
      hairType: '4c',
      hairPorosity: 'high',
      nailType: 'enhanced',
    });
    const card = screen.getByRole('region', { name: 'Your glow score' });
    expect(within(card).getByText(String(expected.score))).toBeInTheDocument();
    expect(within(card).getByText('/100')).toBeInTheDocument();
    const parts = within(card).getByRole('list', { name: 'Glow score parts' });
    const items = within(parts).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      `Skin${expected.parts.skin}`,
      `Hair${expected.parts.hair}`,
      `Nails${expected.parts.nails}`,
      `Visits${expected.parts.visits}`,
      `Streak${expected.parts.streak}`,
      `Routine${expected.parts.routine}`,
    ]);
    expect(expected.deltaPercent).not.toBeNull();
    expect(within(card).getByText(/vs last 30 days/)).toBeInTheDocument();
  });

  it('explains the score without any skin or medical claim', () => {
    renderToday();
    fireEvent.click(screen.getByRole('button', { name: 'How is this worked out?' }));
    const sheet = screen.getByRole('dialog', { name: 'How your glow score works' });
    expect(sheet).toHaveTextContent('It does not look at your skin and it is not medical advice.');
  });
});

describe('Today tabs', () => {
  it('opens on Overview with the visit strip, insights and recommendations', () => {
    renderToday();
    expect(screen.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('button', { name: /Next visit: Hydrafacial, Serein Skin Studio/ }),
    ).toHaveTextContent('In 3 hours');
    // Her gel manicure was 18 days ago (nails every 21 days), so rebooking leads; then a tip.
    const insights = screen.getByRole('region', { name: "Today's insights" });
    const cards = within(insights).getAllByRole('listitem');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent(/nail visit/);
    expect(cards[0]).toHaveTextContent('Due in 3 days. Last visit 4 December');
    expect(cards[1]).toHaveTextContent(/Draft, Paula to replace\./);
    expect(screen.getByRole('region', { name: 'Recommended for you' })).toBeInTheDocument();
    // The 1.6 For you row is merged into Recommended.
    expect(screen.queryByRole('region', { name: 'For you' })).toBeNull();
  });

  it('keeps the checklist in Routine, ticking a step', () => {
    const { onToggle } = renderToday();
    expect(screen.queryByRole('checkbox', { name: 'SPF 30+' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Routine' }));
    expect(screen.getByRole('progressbar', { name: '3 of 4 steps done' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'SPF 30+' }));
    expect(onToggle).toHaveBeenCalledWith('m4', true);
  });

  it("the Routine tab lists this morning's steps due today", () => {
    renderToday({ initialTab: 'routine' });
    expect(screen.getAllByRole('checkbox')).toHaveLength(4);
    expect(screen.getByText('Evening routine').closest('button')).toHaveTextContent('9:00 PM');
  });

  it('draws 30 bars in Progress', async () => {
    renderToday();
    fireEvent.click(screen.getByRole('tab', { name: 'Progress' }));
    const chart = await screen.findByRole('img', {
      name: /Steps done each day for the last 30 days/,
    });
    expect(chart.querySelectorAll('[data-bar]')).toHaveLength(30);
    expect(screen.getByText('12 day')).toBeInTheDocument();
  });

  it('lists visits kept and missed in Visits', async () => {
    renderToday();
    fireEvent.click(screen.getByRole('tab', { name: 'Visits' }));
    expect((await screen.findAllByText('Silk press')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Kept').length).toBeGreaterThan(0);
    expect(screen.getByText('Missed')).toBeInTheDocument();
    // Today's Hydrafacial and the silk press on the 28th.
    expect(screen.getAllByText('Booked')).toHaveLength(2);
  });
});

describe('Recommended for you', () => {
  const section = () => screen.getByRole('region', { name: 'Recommended for you' });

  it('shows two Draft catalogue products with a reason from her answers', () => {
    renderToday();
    const cards = within(section()).getAllByRole('listitem');
    expect(cards).toHaveLength(2);
    for (const card of cards) expect(card).toHaveTextContent(/\(Draft\)/);
    expect(section()).toHaveTextContent(/For (combination skin|coily hair|your nails)/);
  });

  it('the plus hands over the product (saved and its step added)', () => {
    const { onAddProduct } = renderToday();
    const plus = within(section()).getAllByRole('button', { name: /^Add .* routine$/ })[0]!;
    fireEvent.click(plus);
    expect(onAddProduct).toHaveBeenCalledWith(
      expect.objectContaining({ step: expect.objectContaining({ detail: 'From Recommended' }) }),
    );
  });

  it('a product she saved is not offered again, and shows as added while Today is open', () => {
    const { rerender, onAddProduct } = renderToday();
    const first = within(section()).getAllByRole('listitem')[0]!;
    const name = first.querySelector('p')!.textContent!;
    const id = SNAP.catalogue.find((c) => c.name === name)!.id;
    const saved: PlannerSnapshot = {
      ...SNAP,
      products: [{ id: 'mp1', catalogueProductId: id, name, category: 'skin', addedAt: '' }],
    };
    rerender(
      <Today
        now={NOW}
        snapshot={saved}
        memberId="amara"
        initialTab="overview"
        onToggle={vi.fn()}
        onOpenCalendar={vi.fn()}
        onOpenEvening={vi.fn()}
        onOpenReminders={vi.fn()}
        onAddProduct={onAddProduct}
      />,
    );
    expect(within(section()).getByText(`Added to your ${'morning'} routine`, { exact: false }));
  });

  it('"Not for me" is a 48 px control that turns the product down', () => {
    const { onDismissProduct } = renderToday();
    const button = within(section()).getAllByRole('button', { name: /^Not for me:/ })[0]!;
    expect(button).toHaveClass('min-h-12');
    fireEvent.click(button);
    expect(onDismissProduct).toHaveBeenCalledOnce();
  });

  it('a product she turned down is replaced by another', () => {
    renderToday();
    const names = within(section())
      .getAllByRole('listitem')
      .map((li) => li.querySelector('p')!.textContent!);
    const id = SNAP.catalogue.find((c) => c.name === names[0])!.id;
    renderToday({
      snapshot: {
        ...SNAP,
        dismissals: [{ itemType: 'product', itemId: id, dismissedAt: '' }],
      },
    });
    const sections = screen.getAllByRole('region', { name: 'Recommended for you' });
    expect(sections[1]).not.toHaveTextContent(names[0]!);
  });

  it("avoids yesterday's products when others fit", () => {
    renderToday();
    const names = within(section())
      .getAllByRole('listitem')
      .map((li) => li.querySelector('p')!.textContent!);
    const ids = names.map((n) => SNAP.catalogue.find((c) => c.name === n)!.id);
    renderToday({ yesterdayPicks: { tipId: null, productIds: ids } });
    const sections = screen.getAllByRole('region', { name: 'Recommended for you' });
    for (const n of names) expect(sections[1]).not.toHaveTextContent(n);
  });

  it("reports today's tip and products so tomorrow can differ", () => {
    const { onPicks } = renderToday();
    expect(onPicks).toHaveBeenCalledWith(
      expect.objectContaining({ tipId: expect.any(String), productIds: expect.any(Array) }),
    );
    expect(onPicks.mock.calls.at(-1)![0].productIds).toHaveLength(2);
  });

  it('the heart marks and unmarks', () => {
    renderToday();
    const heart = within(section()).getAllByRole('button', { name: /^Save / })[0]!;
    expect(heart).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(heart);
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(heart);
    expect(heart).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('Today on real data (task 1.13)', () => {
  it('loading shows skeletons; an error offers Retry', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <Today
        now={NOW}
        snapshot={EMPTY_SNAPSHOT}
        memberId="amara"
        status="loading"
        initialTab="overview"
        onToggle={vi.fn()}
        onOpenCalendar={vi.fn()}
        onOpenEvening={vi.fn()}
        onOpenReminders={vi.fn()}
      />,
    );
    expect(screen.getByRole('status', { name: 'Loading your day' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Your glow score' })).toBeNull();
    rerender(
      <Today
        now={NOW}
        snapshot={EMPTY_SNAPSHOT}
        memberId="amara"
        status="error"
        onRetry={onRetry}
        initialTab="overview"
        onToggle={vi.fn()}
        onOpenCalendar={vi.fn()}
        onOpenEvening={vi.fn()}
        onOpenReminders={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('a new member sees calm empty states and no visit strip', () => {
    renderToday({ snapshot: { ...EMPTY_SNAPSHOT }, survey: null });
    expect(screen.queryByRole('button', { name: /Next visit/ })).toBeNull();
    expect(screen.getByText('Nothing planned yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Routine' }));
    expect(screen.getByText('Add your first step in Routines.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Visits' }));
    expect(screen.getByText('No visits yet')).toBeInTheDocument();
  });

  it('the next visit strip shows the next booking when none is today', () => {
    renderToday({ now: new Date('2026-12-22T18:00:00+03:00') });
    expect(
      screen.getByRole('button', {
        name: 'Next visit: Silk press and trim, Maison Texture Atelier, on Mon 28 Dec at 10:00 AM',
      }),
    ).toBeInTheDocument();
  });
});

describe('Today follows her survey answers', () => {
  const section = () => screen.getByRole('region', { name: 'Recommended for you' });

  it('picks products from her own answers and re-picks when they change', () => {
    const { rerender } = renderToday({ survey: { skinType: 'dry' } });
    expect(within(section()).getAllByText('For dry skin').length).toBeGreaterThan(0);
    rerender(
      <Today
        now={NOW}
        snapshot={SNAP}
        memberId="amara"
        initialTab="overview"
        onToggle={vi.fn()}
        onOpenCalendar={vi.fn()}
        onOpenEvening={vi.fn()}
        onOpenReminders={vi.fn()}
        survey={{ skinType: 'oily' }}
      />,
    );
    expect(within(section()).getAllByText('For oily skin').length).toBeGreaterThan(0);
    expect(within(section()).queryByText('For dry skin')).toBeNull();
  });

  it('shows no products when she skipped the survey', () => {
    renderToday({ survey: null });
    expect(screen.queryByRole('region', { name: 'Recommended for you' })).toBeNull();
  });

  it('uses her answered areas for the glow score survey part', () => {
    // With no steps yet, the area parts rest on whether she answered that part of the survey.
    const empty = { ...EMPTY_SNAPSHOT };
    const skipped = glowOf(empty, {});
    const answered = glowOf(empty, { skinType: 'dry', hairType: '4c', nailFrequency: 'weekly' });
    expect(answered.parts.skin).toBeGreaterThan(skipped.parts.skin);
    expect(answered.parts.hair).toBeGreaterThan(skipped.parts.hair);
    expect(answered.parts.nails).toBeGreaterThan(skipped.parts.nails);

    renderToday({ snapshot: empty, survey: {} });
    const card = screen.getByRole('region', { name: 'Your glow score' });
    expect(within(card).getByText(String(skipped.score))).toBeInTheDocument();
  });
});
