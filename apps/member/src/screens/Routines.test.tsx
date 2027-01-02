import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { SAMPLE_STEPS, type SampleStep } from '../sample/data';
import { Routines } from './Routines';

// Tuesday 22 December 2026, 11:30 in Nairobi: 4 morning and 3 evening steps are today's.
const NOW = new Date('2026-12-22T11:30:00+03:00');
const TODAY_IDS = ['m1', 'm2', 'm3', 'm4', 'e1', 'e2', 'e3'];

function Harness({
  steps: initialSteps = SAMPLE_STEPS,
  done: initialDone = {},
  maxSteps = null,
}: {
  steps?: SampleStep[];
  done?: Record<string, boolean>;
  maxSteps?: number | null;
}) {
  const [steps, setSteps] = useState(initialSteps);
  const [done, setDone] = useState(initialDone);
  return (
    <Routines
      now={NOW}
      steps={steps}
      done={done}
      maxSteps={maxSteps}
      onToggle={(id, next) => setDone((d) => ({ ...d, [id]: next }))}
      onAddStep={(s) =>
        setSteps((current) => [...current, { id: `new-${current.length}`, detail: '', ...s }])
      }
    />
  );
}

const ring = () => screen.getByTestId('ring-card');
const allDone = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, true]));

describe('Routines Day view (task 1.12)', () => {
  it('ring: 0 of 0 says there are no steps yet', () => {
    render(<Harness steps={[]} />);
    expect(ring()).toHaveAccessibleName('No steps today yet');
    expect(within(ring()).getByText('0')).toBeInTheDocument();
    expect(screen.getByText('No steps for this day.')).toBeInTheDocument();
  });

  it('ring: 3 left after ticking 4 of 7', () => {
    render(<Harness done={allDone(['m1', 'm2', 'm3', 'm4'])} />);
    expect(ring()).toHaveAccessibleName('4 of 7 done, 3 left today');
    expect(within(ring()).getByText('3')).toBeInTheDocument();
    expect(within(ring()).getByText('left today')).toBeInTheDocument();
    expect(ring()).toHaveAttribute('data-share', (4 / 7).toFixed(2));
  });

  it('ring: all done shows the dewdrop line once the last tick lands', () => {
    render(<Harness done={allDone(TODAY_IDS.slice(0, 6))} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Moisturiser', checked: false }));
    expect(ring()).toHaveAccessibleName('All 7 steps done today');
    expect(screen.getByText('All done')).toBeInTheDocument();
    expect(screen.getByText('Lovely. You are glowing today.')).toBeInTheDocument();
  });

  it('rows show the category dot, the routine line and a 48 px tick', () => {
    render(<Harness />);
    const rows = screen.getAllByTestId('checklist-row');
    expect(rows).toHaveLength(7);
    const first = rows[0]!;
    expect(within(first).getByTestId('area-dot')).toHaveClass('bg-sage');
    expect(first).toHaveTextContent('Morning routine · 7:00 AM');
    expect(within(first).getByRole('checkbox', { name: 'Gentle cleanser' })).toHaveClass('h-12');
  });
});

describe('Routines Day and Week', () => {
  it('switches to the week strip and back; another day is read only', () => {
    render(<Harness done={allDone(['m1'])} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Week' }));
    expect(screen.queryByTestId('ring-card')).toBeNull();
    expect(screen.getByRole('list', { name: 'This week' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tuesday, today' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getAllByRole('checkbox')).toHaveLength(7);

    // Wednesday brings its weekly exfoliation and no ticks.
    fireEvent.click(screen.getByRole('button', { name: 'Wednesday' }));
    expect(screen.getByRole('heading', { name: 'Wednesday' })).toBeInTheDocument();
    expect(screen.getByText('Gentle exfoliation')).toBeInTheDocument();
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Day' }));
    expect(ring()).toBeInTheDocument();
  });
});

describe('Routines quick add', () => {
  const field = () => screen.getByRole('textbox', { name: 'Add a step for today' });
  const add = () => screen.getByRole('button', { name: 'Add' });

  it('Add stays disabled while the field is empty or blank', () => {
    render(<Harness />);
    expect(add()).toBeDisabled();
    fireEvent.change(field(), { target: { value: '   ' } });
    expect(add()).toBeDisabled();
  });

  it('adds a trimmed step to today and clears the field', () => {
    render(<Harness />);
    fireEvent.change(field(), { target: { value: '  Lip balm  ' } });
    fireEvent.click(add());
    expect(screen.getByText('Lip balm')).toBeInTheDocument();
    expect(field()).toHaveValue('');
    expect(ring()).toHaveAccessibleName('0 of 8 done, 8 left today');
  });

  it('shows the plan limit with the server wording and adds nothing', () => {
    render(<Harness maxSteps={6} />);
    fireEvent.change(field(), { target: { value: 'Lip balm' } });
    fireEvent.click(add());
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your plan allows 6 routine steps. Upgrade for more.',
    );
    expect(screen.queryByText('Lip balm', { selector: 'span' })).toBeNull();
  });
});
