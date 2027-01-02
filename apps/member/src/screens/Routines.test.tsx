import type { Completion, Step } from '@poise/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { sampleSteps } from '../planner/fakeApi';
import type { NewStep } from '../planner/PlannerProvider';
import { Routines, type RoutinesProps } from './Routines';

// Tuesday 22 December 2026, 11:30 in Nairobi: 4 morning and 3 evening steps are today's.
const NOW = new Date('2026-12-22T11:30:00+03:00');
const TODAY = '2026-12-22';
const TODAY_IDS = ['m1', 'm2', 'm3', 'm4', 'e1', 'e2', 'e3'];
const SAMPLE = sampleSteps(TODAY);

function Harness({
  steps: initialSteps = SAMPLE,
  done: initialDone = {},
  completions: initialCompletions,
  maxSteps = null,
  addResult = null,
  ...rest
}: {
  steps?: Step[];
  done?: Record<string, boolean>;
  completions?: Completion[];
  maxSteps?: number | null;
  addResult?: string | null;
} & Partial<RoutinesProps>) {
  const [steps, setSteps] = useState(initialSteps);
  const [completions, setCompletions] = useState<Completion[]>(
    initialCompletions ??
      Object.keys(initialDone)
        .filter((id) => initialDone[id])
        .map((stepId) => ({ stepId, date: TODAY })),
  );
  const add = async (s: NewStep) => {
    if (addResult) return addResult;
    setSteps((current) => [
      ...current,
      {
        ...SAMPLE[0]!,
        id: `new-${current.length}`,
        name: s.name,
        part: s.part,
        detail: null,
        area: 'other',
        reminderTime: s.reminderTime ?? null,
        cadence: s.cadence ?? 'daily',
        weekdays: s.weekdays ?? [],
        startDate: TODAY,
      },
    ]);
    return null;
  };
  return (
    <Routines
      now={NOW}
      today={TODAY}
      steps={steps}
      completions={completions}
      maxSteps={maxSteps}
      onToggle={(id, next) =>
        setCompletions((c) =>
          next
            ? [...c, { stepId: id, date: TODAY }]
            : c.filter((x) => !(x.stepId === id && x.date === TODAY)),
        )
      }
      onAddStep={add}
      onUpdateStep={(step) => setSteps((c) => c.map((x) => (x.id === step.id ? step : x)))}
      onDeleteStep={(id) => setSteps((c) => c.filter((x) => x.id !== id))}
      {...rest}
    />
  );
}

const ring = () => screen.getByTestId('ring-card');
const allDone = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, true]));

describe('Routines Day view (task 1.12)', () => {
  it('ring: 0 of 0 says there are no steps yet, with the calm empty state', () => {
    render(<Harness steps={[]} />);
    expect(ring()).toHaveAccessibleName('No steps today yet');
    expect(within(ring()).getByText('0')).toBeInTheDocument();
    expect(screen.getByText('Nothing planned yet')).toBeInTheDocument();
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

  it('adds a trimmed step to today and clears the field', async () => {
    render(<Harness />);
    fireEvent.change(field(), { target: { value: '  Lip balm  ' } });
    await act(async () => fireEvent.click(add()));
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

describe('Routines on real data (task 1.13)', () => {
  it('shows the server refusal in its own words and keeps what she typed', async () => {
    render(<Harness addResult="Your plan allows 6 routine steps. Upgrade for more." />);
    const field = screen.getByRole('textbox', { name: 'Add a step for today' });
    fireEvent.change(field, { target: { value: 'Lip balm' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add' })));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your plan allows 6 routine steps. Upgrade for more.',
    );
    expect(field).toHaveValue('Lip balm');
  });

  it('edits the schedule to chosen days and deletes a step', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Night serum' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chosen days' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save step' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose at least one day.');
    fireEvent.click(screen.getByRole('button', { name: 'Fri' }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save step' })));
    // Tuesday is not a Friday, so the step leaves today's list.
    expect(screen.queryByText('Night serum')).toBeNull();
    expect(ring()).toHaveAccessibleName('0 of 6 done, 6 left today');

    fireEvent.click(screen.getByRole('button', { name: 'Edit Cleansing balm' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete step' }));
    expect(screen.queryByText('Cleansing balm')).toBeNull();
    expect(ring()).toHaveAccessibleName('0 of 5 done, 5 left today');
  });

  it('the week fills from her ticks, shows her streak, and past days show what she did', () => {
    // Monday 21st: everything due was done; Sunday 20th too. Today has one tick.
    const mondayDue = ['m1', 'm2', 'm3', 'm4', 'e1', 'e2', 'e3'];
    const sundayDue = mondayDue;
    const completions: Completion[] = [
      ...mondayDue.map((stepId) => ({ stepId, date: '2026-12-21' })),
      ...sundayDue.map((stepId) => ({ stepId, date: '2026-12-20' })),
      { stepId: 'm1', date: TODAY },
    ];
    render(<Harness completions={completions} initialView="week" />);
    expect(screen.getByText('2 day streak')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Monday' }));
    expect(screen.getAllByLabelText('Done')).toHaveLength(7);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });

  it('loading shows a skeleton; an error offers Retry', () => {
    const retry = vi.fn();
    const { rerender } = render(<Harness status="loading" />);
    expect(screen.getByRole('status', { name: 'Loading your routines' })).toBeInTheDocument();
    expect(screen.queryByTestId('ring-card')).toBeNull();
    rerender(<Harness status="error" onRetry={retry} />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'We could not load this. Check your connection and try again.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
