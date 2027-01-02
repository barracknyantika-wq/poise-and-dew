import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { markSplashShown } from '../app/splash';
import { EMPTY_ANSWERS } from '../survey/api';
import { testServices } from '../test/services';
import { WelcomeAboard } from './WelcomeAboard';

describe('Welcome aboard (task 1.14)', () => {
  it('greets her, shows the dewdrop with three ripples, a faint leaf and three tiles', () => {
    const onBegin = vi.fn();
    render(<WelcomeAboard name="Nifa" onBegin={onBegin} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome, Nifa.' })).toBeInTheDocument();
    expect(screen.getByText('Your beauty planner is ready.')).toBeInTheDocument();
    expect(screen.getAllByTestId('welcome-ripple')).toHaveLength(3);
    expect(screen.getByTestId('welcome-leaf').getAttribute('class')).toContain('opacity-[0.06]');
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Visits',
      'Routines',
      'Lounge',
    ]);
    fireEvent.click(screen.getByRole('button', { name: "Let's begin" }));
    expect(onBegin).toHaveBeenCalledTimes(1);
  });

  it('without a name it simply says Welcome.', () => {
    render(<WelcomeAboard name={null} onBegin={() => undefined} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome.' })).toBeInTheDocument();
  });

  it('shows a name typed in capitals in Title Case, and stores it as typed', async () => {
    markSplashShown();
    const { services, api } = testServices({ surveyAnswers: EMPTY_ANSWERS });
    api.members.set('nifa@example.test', {
      id: 'fake-nifa',
      email: 'nifa@example.test',
      password: 'dew-every-day',
      name: 'NIFA',
      confirmed: true,
      surveyCompleted: false,
      welcomed: false,
      analytics: null,
    });
    await api.signIn('nifa@example.test', 'dew-every-day');
    render(<App services={services} />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome, Nifa.' }),
    ).toBeInTheDocument();
    expect(api.members.get('nifa@example.test')?.name).toBe('NIFA');
  });
});
