import { act, fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import { markSplashShown } from '../app/splash';
import { DEMO_MEMBER } from './fakeApi';
import { AuthProvider, SESSION_ENDED_NOTICE } from './AuthProvider';
import { HEADLINES } from './scene';
import { RESEND_SECONDS, VerifyCode } from './screens/CodeAndPassword';
import { memoryStore } from './storage';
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
  return screen.findByRole('heading', { name: 'Sign in' });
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
    'privacy_consent',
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

  it('explains a wrong password calmly', async () => {
    render(<App services={testServices().services} />);
    await openSignIn();
    type('Email', DEMO_MEMBER.email);
    type('Password', 'not-the-password');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That email and password do not match',
    );
  });

  it('a new member signs up, confirms her code, chooses consent, then sees the survey', async () => {
    const { services, api } = testServices();
    render(<App services={services} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Create an account' }));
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
      await screen.findByRole('heading', { name: 'Help us make Poise and Dew better?' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(
      await screen.findByRole('heading', { name: 'How would you describe your skin?' }),
    ).toBeInTheDocument();
    expect(api.members.get('wanjiru@example.test')?.analytics).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(await main()).toBeInTheDocument();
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
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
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

  it('lets her change her analytics choice in Me, saved to consents', async () => {
    const { services, api } = testServices({ signedInAs: DEMO_MEMBER });
    render(<App services={services} />);
    fireEvent.click(within(await main()).getByRole('button', { name: 'Me' }));
    fireEvent.click(await screen.findByRole('button', { name: /Privacy and consent/ }));
    const toggle = await screen.findByRole('switch', { name: 'Share anonymous usage' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    await act(async () => {});
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(api.members.get(DEMO_MEMBER.email)?.analytics).toBe(true);
  });
});

describe('welcome and the photo hero', () => {
  it('goes from Welcome to Sign in and back, changing the headline over the photo', async () => {
    render(<App services={testServices().services} />);
    expect(await welcome()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create an account' })).toBeInTheDocument();

    await openSignIn();
    expect(await screen.findByRole('heading', { name: HEADLINES.sign_in })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(await welcome()).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(await screen.findByRole('heading', { name: HEADLINES.sign_up })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
  });

  it('uses the same hero for forgot password and the code screen', async () => {
    render(<App services={testServices().services} />);
    await openSignIn();
    type('Email', DEMO_MEMBER.email);
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    expect(await screen.findByRole('heading', { name: HEADLINES.forgot })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Send me a code' }));
    expect(await screen.findByRole('heading', { name: HEADLINES.verify })).toBeInTheDocument();
    expect(screen.getAllByTestId('auth-hero')).toHaveLength(1);
  });

  it('carries only a handful of dew sparkles', async () => {
    render(<App services={testServices().services} />);
    await welcome();
    expect(screen.getAllByTestId('dew-sparkle').length).toBeLessThanOrEqual(6);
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
