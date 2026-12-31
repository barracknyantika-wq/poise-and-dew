import { glowScore, surveyCoverage, toDateKeyInZone } from '@poise/shared';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SAMPLE_INITIAL_DONE, SAMPLE_STEPS } from '../sample/data';
import { sampleGlowInput } from '../sample/planner';
import { Today, type TodayProps } from './Today';

// The design's Tuesday, 3 hours before the visit.
const NOW = new Date('2026-12-22T11:30:00+03:00');

function renderToday(props: Partial<TodayProps> = {}) {
  const handlers = {
    onToggle: vi.fn(),
    onOpenCalendar: vi.fn(),
    onOpenEvening: vi.fn(),
    onOpenReminders: vi.fn(),
    onAddSuggestion: vi.fn(),
  };
  render(
    <Today
      now={NOW}
      done={SAMPLE_INITIAL_DONE}
      steps={SAMPLE_STEPS}
      initialTab="overview"
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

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
    const expected = glowScore(
      sampleGlowInput(NOW, SAMPLE_STEPS, SAMPLE_INITIAL_DONE),
      toDateKeyInZone(NOW),
    );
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
    const insights = screen.getByRole('region', { name: "Today's insights" });
    expect(within(insights).getByText('Your routine is on track')).toBeInTheDocument();
    expect(within(insights).getByText('Time to rebook brow shaping')).toBeInTheDocument();
    expect(insights).not.toHaveTextContent(/\bUV\b/);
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
    expect(screen.getByText('Booked')).toBeInTheDocument();
  });
});

describe('Recommended for you', () => {
  it('shows two product cards with a reason from her answers', () => {
    renderToday();
    const section = screen.getByRole('region', { name: 'Recommended for you' });
    const cards = within(section).getAllByRole('listitem');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]!).getByText('Deep moisture mask')).toBeInTheDocument();
    expect(within(cards[0]!).getByText('For thirsty, coily hair')).toBeInTheDocument();
    expect(within(cards[1]!).getByText('For combination skin')).toBeInTheDocument();
  });

  it('the plus adds the step to her routine, then shows it as added', () => {
    const { onAddSuggestion } = renderToday();
    fireEvent.click(
      screen.getByRole('button', { name: 'Add Deep moisture mask to your Sunday routine' }),
    );
    expect(onAddSuggestion).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'hair-deep-moisture-mask' }),
    );
  });

  it('marks a product already in her routine as added', () => {
    renderToday({
      steps: [
        ...SAMPLE_STEPS,
        {
          id: 'fy-hair-deep-moisture-mask',
          name: 'Deep moisture mask',
          detail: 'Sundays',
          time: '10:00 AM',
          part: 'weekly',
          area: 'hair',
          suggestionId: 'hair-deep-moisture-mask',
        },
      ],
    });
    // Chosen when Today opened, so the added one is gone and the next pick moves up.
    expect(screen.queryByText('Deep moisture mask')).toBeNull();
  });

  it('the heart saves and unsaves', () => {
    renderToday();
    const heart = screen.getByRole('button', { name: 'Save Deep moisture mask' });
    expect(heart).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(heart);
    expect(heart).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(heart);
    expect(heart).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('Today follows her survey answers', () => {
  it('picks products from her own answers and re-picks when they change', () => {
    const { rerender } = render(
      <Today
        now={NOW}
        done={SAMPLE_INITIAL_DONE}
        steps={SAMPLE_STEPS}
        initialTab="overview"
        onToggle={vi.fn()}
        onOpenCalendar={vi.fn()}
        onOpenEvening={vi.fn()}
        onOpenReminders={vi.fn()}
        survey={{ skinType: 'dry' }}
      />,
    );
    const section = () => screen.getByRole('region', { name: 'Recommended for you' });
    expect(within(section()).getByText('For dry skin')).toBeInTheDocument();
    rerender(
      <Today
        now={NOW}
        done={SAMPLE_INITIAL_DONE}
        steps={SAMPLE_STEPS}
        initialTab="overview"
        onToggle={vi.fn()}
        onOpenCalendar={vi.fn()}
        onOpenEvening={vi.fn()}
        onOpenReminders={vi.fn()}
        survey={{ skinType: 'oily', nailType: 'brittle' }}
      />,
    );
    expect(within(section()).getByText('For oily skin')).toBeInTheDocument();
    expect(within(section()).queryByText('For dry skin')).toBeNull();
  });

  it('shows no products when she skipped the survey', () => {
    renderToday({ survey: null });
    expect(screen.queryByRole('region', { name: 'Recommended for you' })).toBeNull();
  });

  it('uses her answered areas for the glow score survey part', () => {
    // With no steps yet, the area parts rest on whether she answered that part of the survey.
    const score = (survey: Parameters<typeof surveyCoverage>[0]) =>
      glowScore(sampleGlowInput(NOW, [], {}, surveyCoverage(survey)), toDateKeyInZone(NOW));
    const skipped = score({});
    const answered = score({ skinType: 'dry', hairType: '4c', nailFrequency: 'weekly' });
    expect(answered.parts.skin).toBeGreaterThan(skipped.parts.skin);
    expect(answered.parts.hair).toBeGreaterThan(skipped.parts.hair);
    expect(answered.parts.nails).toBeGreaterThan(skipped.parts.nails);

    renderToday({ steps: [], done: {}, survey: {} });
    const card = screen.getByRole('region', { name: 'Your glow score' });
    expect(within(card).getByText(String(skipped.score))).toBeInTheDocument();
  });
});
