import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { analytics } from '@poise/shared';
import App from '../App';
import { markSplashShown } from '../app/splash';
import { DEMO_MEMBER } from './fakeApi';
import { AuthProvider, SESSION_ENDED_NOTICE } from './AuthProvider';
import { HEADLINES } from './scene';
import { RESEND_SECONDS, VerifyCode } from './screens/CodeAndPassword';
import { memoryStore } from './storage';
import { EMPTY_ANSWERS } from '../survey/api';
import { testServices } from '../test/services';
import { createFakeAuthApi } from './fakeApi';

beforeEach(() => {
  markSplashShown();
  window.history.replaceState(null, '', '/');
});

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const enterCode = (code: string) =>
  fireEvent.paste(screen.getByLabelText('Digit 1 of 6'), {
    clipboardData: { getData: () => code },
  });
const main = () => screen.findByRole('navigation', { name: 'Main' });
const welcome = () => screen.findByRole('heading', { name: HEADLINES.welcome });
/** From Welcome to the Sign in form (waits for the exit animation). */
const openSignIn = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
  return screen.findByRole('heading', { name: 'Welcome back' });
};

describe('route guard', () => {
  it('shows only the welcome screen without a session', async () => {
    render(<App services={testServices().services} />);
    expect(await welcome()).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });

  it.each([
    'today',
    'calendar',
    'routines',
    'reminders',
    'me',
    'membership',
    'account',
    'terms',
    'help',
    'survey',
  ])('a dev URL cannot open %s without a session', async (screenId) => {
    window.history.replaceState(null, '', `/?screen=${screenId}`);
    render(<App services={testServices().services} />);
    expect(await welcome()).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
  });

  it('opens the app with a stored session', async () => {
    render(<App services={testServices({ signedInAs: DEMO_MEMBER }).services} />);
    expect(await main()).toBeInTheDocument();
  });
});

describe('session flow', () => {
  it('a returning member signs in and lands on Today', async () => {
    render(<App services={testServices().services} />);
    await openSignIn();
    type('Email', DEMO_MEMBER.email);
    type('Password', DEMO_MEMBER.password);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    const nav = await main();
    expect(within(nav).getByRole('button', { name: 'Today' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('explains a wrong password calmly, under the password field', async () => {
    render(<App services={testServices().services} />);
    await openSignIn();
    type('Email', DEMO_MEMBER.email);
    type('Password', 'not-the-password');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(
        /That email and password do not match/,
      ),
    );
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText(/invalid_credentials|AuthApiError/)).not.toBeInTheDocument();
  });

  it('a new member signs up, confirms her code, sees Welcome, then the survey (no analytics question)', async () => {
    const sent: string[] = [];
    analytics.setTransport((name) => sent.push(name));
    const { services, api, survey } = testServices({ surveyAnswers: EMPTY_ANSWERS });
    render(<App services={services} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Get started' }));
    await screen.findByLabelText('First name'); // after the sign in screen's exit animation
    type('First name', 'Wanjiru');
    type('Email', 'wanjiru@example.test');
    type('Password', 'dew-every-day');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(api.sentCodes).toEqual([{ email: 'wanjiru@example.test', kind: 'signup' }]);

    enterCode('000000');
    fireEvent.click(screen.getByRole('button', { name: 'Confirm my email' }));
    expect(await screen.findByText(/That code did not work/)).toBeInTheDocument();

    enterCode('123456');
    fireEvent.click(screen.getByRole('button', { name: 'Confirm my email' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome, Wanjiru.' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Visits',
      'Routines',
      'Lounge',
    ]);
    expect(screen.queryByText('Help us make Poise and Dew better?')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: "Let's begin" }));
    // Task 1.12: the photo step comes next, with no bar, and Skip for now always works.
    expect(await screen.findByRole('heading', { name: 'Add your photo' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    expect(await screen.findByRole('heading', { name: 'What is your name?' })).toBeInTheDocument();
    expect(api.members.get('wanjiru@example.test')?.welcomed).toBe(true);
    expect(api.members.get('wanjiru@example.test')?.photoStepSeen).toBe(true);
    // Analytics is off by default: no choice recorded, and nothing can be sent.
    expect(api.members.get('wanjiru@example.test')?.analytics).toBeNull();
    expect(analytics.track('screen_opened', { screen: 'survey' })).toBe(false);

    // Every question can be skipped; the summary's Finish saves and opens the app.
    for (let step = 1; step < 7; step++) {
      await screen.findByText(`Step ${step} of 7`);
      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    }
    await screen.findByText('Step 7 of 7');
    fireEvent.click(await screen.findByRole('button', { name: 'Finish' }));
    expect(await main()).toBeInTheDocument();
    expect(survey.completed).toBe(true);
    expect(survey.consents).toEqual([]);
    expect(analytics.track('screen_opened', { screen: 'today' })).toBe(false);
    expect(sent).toEqual([]);
    analytics.setTransport(null);
  });

  it("shows Welcome only once: after Let's begin, reopening the app goes on to the survey", async () => {
    const { services, api } = testServices({ surveyAnswers: EMPTY_ANSWERS });
    api.members.set('new@example.test', {
      id: 'fake-new',
      email: 'new@example.test',
      password: 'dew-every-day',
      name: 'Njeri',
      confirmed: true,
      surveyCompleted: false,
      welcomed: false,
      analytics: null,
    });
    await api.signIn('new@example.test', 'dew-every-day');
    const first = render(<App services={services} />);
    fireEvent.click(await screen.findByRole('button', { name: "Let's begin" }));
    await screen.findByRole('heading', { name: 'What is your name?' });
    first.unmount();

    render(<App services={services} />);
    expect(await screen.findByRole('heading', { name: 'What is your name?' })).toBeInTheDocument();
    expect(screen.queryByTestId('welcome-aboard')).toBeNull();
  });

  it('a returning member never sees Welcome or the photo step', async () => {
    render(<App services={testServices({ signedInAs: DEMO_MEMBER }).services} />);
    expect(await main()).toBeInTheDocument();
    expect(screen.queryByTestId('welcome-aboard')).toBeNull();
    expect(screen.queryByTestId('photo-step')).toBeNull();
  });

  it('remembers Skip for now: the photo step never comes back', async () => {
    const { services, api } = testServices({ surveyAnswers: EMPTY_ANSWERS });
    api.members.set('skip@example.test', {
      id: 'fake-skip',
      email: 'skip@example.test',
      password: 'dew-every-day',
      name: 'Akinyi',
      confirmed: true,
      surveyCompleted: false,
      welcomed: true,
      photoStepSeen: false,
      analytics: null,
    });
    await api.signIn('skip@example.test', 'dew-every-day');
    const first = render(<App services={services} />);
    expect(await screen.findByRole('heading', { name: 'Add your photo' })).toBeInTheDocument();
    expect(screen.getByText('Shown next to your nickname in the Lounge.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose a photo' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Skip for now' }));
    await screen.findByRole('heading', { name: 'What is your name?' });
    first.unmount();

    render(<App services={services} />);
    expect(await screen.findByRole('heading', { name: 'What is your name?' })).toBeInTheDocument();
    expect(screen.queryByTestId('photo-step')).toBeNull();
    expect(api.members.get('skip@example.test')?.photoStepSeen).toBe(true);
  });

  it('the photo step asks for the picture rules before any picker', async () => {
    const { services, api, avatar } = testServices({ surveyAnswers: EMPTY_ANSWERS });
    api.members.set('rules@example.test', {
      id: 'fake-rules',
      email: 'rules@example.test',
      password: 'dew-every-day',
      name: 'Nia',
      confirmed: true,
      surveyCompleted: false,
      welcomed: true,
      photoStepSeen: false,
      analytics: null,
    });
    await api.signIn('rules@example.test', 'dew-every-day');
    const clicks = vi.spyOn(HTMLInputElement.prototype, 'click');
    render(<App services={services} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Choose a photo' }));
    const rules = await screen.findByRole('dialog', { name: 'Profile picture rules' });
    expect(
      within(rules).getByText('Lounge members can see it. Hide it any time in Me.'),
    ).toBeInTheDocument();
    expect(clicks).not.toHaveBeenCalled();
    fireEvent.click(within(rules).getByRole('button', { name: 'I agree' }));
    await waitFor(() => expect(avatar.rules && avatar.publicConsent).toBe(true));
    await waitFor(() => expect(clicks).toHaveBeenCalledTimes(1));
    expect(clicks.mock.instances[0]).toBe(screen.getByTestId('photo-gallery-input'));
    // The step stays until a photo is saved or she skips.
    expect(screen.getByTestId('photo-step')).toBeInTheDocument();
    clicks.mockRestore();
  });

  it('password reset asks for a new password before entering the app', async () => {
    const { services, api } = testServices();
    render(<App services={services} />);
    await openSignIn();
    type('Email', DEMO_MEMBER.email);
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Send me a code' }));
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();

    enterCode('123456');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(
      await screen.findByRole('heading', { name: 'Choose a new password' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull();

    type('New password', 'a-brand-new-one');
    type('Type it again', 'a-brand-new-one');
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(await main()).toBeInTheDocument();
    expect(api.members.get(DEMO_MEMBER.email)?.password).toBe('a-brand-new-one');
  });

  it('opens offline with a stored session and shows the offline banner', async () => {
    const { services, api } = testServices({ signedInAs: DEMO_MEMBER });
    api.setOffline(true);
    render(<App services={services} />);
    expect(await main()).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(
      screen.getByText('You are offline. Your day is saved on this phone.'),
    ).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByText('You are offline. Your day is saved on this phone.')).toBeNull();
  });

  it('a session ended by the server returns to sign in with a calm message', async () => {
    const { services, api } = testServices({ signedInAs: DEMO_MEMBER });
    render(<App services={services} />);
    await main();
    act(() => api.revokeSession());
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByText(SESSION_ENDED_NOTICE)).toBeInTheDocument();
  });

  it('signing out from Me returns to the welcome screen without a warning', async () => {
    const { services, store } = testServices({ signedInAs: DEMO_MEMBER });
    render(<App services={services} />);
    fireEvent.click(within(await main()).getByRole('button', { name: 'Me' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await welcome()).toBeInTheDocument();
    expect(screen.queryByText(SESSION_ENDED_NOTICE)).toBeNull();
    expect(await store.getItem('pnd.fake.session')).toBeNull();
  });

  it('keeps Google sign in pending: a calm note and no call', async () => {
    const { services, api } = testServices();
    const google = vi.spyOn(api, 'signInWithGoogle');
    render(<App services={services} />);
    await openSignIn();
    fireEvent.click(await screen.findByRole('button', { name: 'Continue with Google' }));
    expect(await screen.findByText(/Google sign in is coming soon/)).toBeInTheDocument();
    expect(google).not.toHaveBeenCalled();
  });

  it('lets her change her analytics choice in Me, Account and privacy, saved to consents', async () => {
    const { services, api } = testServices({ signedInAs: DEMO_MEMBER });
    render(<App services={services} />);
    fireEvent.click(within(await main()).getByRole('button', { name: 'Me' }));
    fireEvent.click(await screen.findByRole('button', { name: /Account and privacy/ }));
    const toggle = await screen.findByRole('switch', { name: 'Share anonymous usage' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    await act(async () => {});
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(api.members.get(DEMO_MEMBER.email)?.analytics).toBe(true);
  });
});

describe('welcome and the photo scene', () => {
  it('goes from Welcome to Sign in and back, and Get started opens sign up', async () => {
    render(<App services={testServices().services} />);
    expect(await welcome()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Get started' })).toBeInTheDocument();

    await openSignIn();
    expect(screen.getByText('Pick up where you left off')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await welcome()).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Get started' }));
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(screen.getByText('Two minutes to your first routine')).toBeInTheDocument();
  });

  it('keeps one photo scene through forgot password and the code screen', async () => {
    render(<App services={testServices().services} />);
    await openSignIn();
    type('Email', DEMO_MEMBER.email);
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    expect(
      await screen.findByRole('heading', { name: 'Forgot your password?' }),
    ).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Send me a code' }));
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
    expect(screen.getAllByTestId('auth-scene')).toHaveLength(1);
    // The chevron goes back one step: from the code to forgot password.
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(
      await screen.findByRole('heading', { name: 'Forgot your password?' }),
    ).toBeInTheDocument();
  });

  it('uses the Welcome portrait, not the old camellia photo', async () => {
    render(<App services={testServices().services} />);
    await openSignIn();
    const img = screen.getByTestId('auth-scene').querySelector('img')!;
    expect(img.getAttribute('src')).toMatch(/welcome/);
    expect(img.getAttribute('src')).not.toMatch(/flower/);
    expect(screen.getByText('Poise and Dew')).toBeInTheDocument();
  });
});

describe('resend code timer', () => {
  afterEach(() => vi.useRealTimers());

  it('offers a new code only after the countdown', async () => {
    vi.useFakeTimers();
    const store = memoryStore();
    const api = createFakeAuthApi({ store, members: [{ ...DEMO_MEMBER }] });
    render(
      <AuthProvider api={api} store={store}>
        <VerifyCode email={DEMO_MEMBER.email} kind="signup" onBack={() => {}} />
      </AuthProvider>,
    );
    expect(
      screen.getByText(`You can ask for a new code in ${RESEND_SECONDS} s`),
    ).toBeInTheDocument();
    for (let i = 0; i < RESEND_SECONDS; i++) {
      act(() => vi.advanceTimersByTime(1000));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    await act(async () => {});
    expect(api.sentCodes).toEqual([{ email: DEMO_MEMBER.email, kind: 'signup' }]);
    expect(screen.getByText('A new code is on its way.')).toBeInTheDocument();
  });
});
