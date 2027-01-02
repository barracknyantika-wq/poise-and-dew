import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { markSplashShown } from '../app/splash';
import { DEMO_MEMBER } from '../auth/fakeApi';
import { LOUNGE_PRESETS } from '../lounge/fakeApi';
import { calendarProps } from '../test/planner';
import { testServices } from '../test/services';
import { Calendar } from './Calendar';
import { Routines } from './Routines';
import { sampleSteps } from '../planner/fakeApi';

const NOW = new Date('2026-12-22T11:30:00+03:00');
const header = () => screen.getByTestId('page-header');

describe('page headers on the tabs (task 1.8)', () => {
  it('Routines: "done today" from the real ticks, in the header and the ring (task 1.12)', () => {
    // Tuesday: 4 morning and 3 evening steps; the weekly ones fall on Wednesday and Saturday.
    render(
      <Routines
        completions={['m1', 'm2', 'm3'].map((stepId) => ({ stepId, date: '2026-12-22' }))}
        onToggle={() => {}}
        steps={sampleSteps('2026-12-22')}
        today="2026-12-22"
        now={NOW}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Routines' })).toBeInTheDocument();
    expect(header()).toHaveTextContent('3 of 7 done today');
    expect(screen.getByTestId('ring-card')).toHaveAttribute('data-share', (3 / 7).toFixed(2));
    fireEvent.click(screen.getByRole('tab', { name: 'Week' }));
    expect(header()).toHaveTextContent('3 of 7 done today');
  });

  it('Calendar: month and year, the visit count, and the month arrows in the header', () => {
    render(<Calendar {...calendarProps(NOW)} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('December 2026');
    // 4, 13, 22 and 28 December; the cancelled pedicure is not counted.
    expect(header()).toHaveTextContent('4 visits this month');
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('January 2027');
  });

  it('Lounge: "Together, privately" while there is no topic, with the avatar', async () => {
    markSplashShown();
    window.history.replaceState(null, '', '/?screen=lounge');
    const t = testServices({ signedInAs: DEMO_MEMBER, loungeAccess: LOUNGE_PRESETS.member });
    render(<App services={t.services} />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Community Lounge' }),
    ).toBeInTheDocument();
    expect(header()).toHaveTextContent('Together, privately');
    fireEvent.click(screen.getByRole('button', { name: 'Open Me' }));
    // Me is a long screen since task 1.14; the slower CI runners need more than the 1 s default.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Me' }, { timeout: 5000 }),
    ).toBeInTheDocument();
  });
});
