import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { markSplashShown } from '../app/splash';
import { DEMO_MEMBER } from '../auth/fakeApi';
import { LOUNGE_PRESETS } from '../lounge/fakeApi';
import { SAMPLE_INITIAL_DONE, SAMPLE_STEPS, sampleVisitCount } from '../sample/data';
import { testServices } from '../test/services';
import { Calendar } from './Calendar';
import { Routines } from './Routines';

const NOW = new Date('2026-12-22T11:30:00+03:00');
const header = () => screen.getByTestId('page-header');

describe('page headers on the tabs (task 1.8)', () => {
  it('Routines: "done this morning" from the real ticks, with a ring, and follows the tab', () => {
    const morning = SAMPLE_STEPS.filter((s) => s.part === 'morning');
    const done = morning.filter((s) => SAMPLE_INITIAL_DONE[s.id]).length;
    render(<Routines done={SAMPLE_INITIAL_DONE} onToggle={() => {}} steps={SAMPLE_STEPS} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Routines' })).toBeInTheDocument();
    expect(header()).toHaveTextContent(`${done} of ${morning.length} done this morning`);
    expect(screen.getByTestId('progress-ring')).toHaveAttribute(
      'data-share',
      (done / morning.length).toFixed(2),
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Evening' }));
    const evening = SAMPLE_STEPS.filter((s) => s.part === 'evening').length;
    expect(header()).toHaveTextContent(`0 of ${evening} done this evening`);
  });

  it('Calendar: month and year, the visit count, and the month arrows in the header', () => {
    render(<Calendar now={NOW} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('December 2026');
    const n = sampleVisitCount(2026, 11);
    expect(header()).toHaveTextContent(n === 1 ? '1 visit this month' : `${n} visits this month`);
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
    expect(await screen.findByRole('heading', { level: 1, name: 'Me' })).toBeInTheDocument();
  });
});
