import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AuthProvider } from './AuthProvider';
import { AuthScene } from './AuthScene';
import { createFakeAuthApi, DEMO_MEMBER } from './fakeApi';
import { SignIn } from './screens/SignIn';
import { SignUp } from './screens/SignUp';
import { memoryStore } from './storage';

const keyboard = vi.hoisted(() => ({ open: false }));
vi.mock('./useKeyboardInset', () => ({
  useKeyboardInset: () => ({ open: keyboard.open, inset: 0 }),
}));

const noop = () => {};

async function renderSignUp(onSignUp?: () => Promise<{ needsCode: boolean }>) {
  const store = memoryStore();
  const api = createFakeAuthApi({ store, members: [{ ...DEMO_MEMBER }] });
  if (onSignUp) api.signUp = onSignUp;
  render(
    <AuthProvider api={api} store={store}>
      <AuthScene onBack={noop}>
        <SignUp onSignIn={noop} onCodeSent={noop} />
      </AuthScene>
    </AuthProvider>,
  );
  await screen.findByRole('heading', { name: 'Create your account' });
}

async function renderSignIn() {
  const store = memoryStore();
  const api = createFakeAuthApi({ store, members: [{ ...DEMO_MEMBER }] });
  render(
    <AuthProvider api={api} store={store}>
      <AuthScene onBack={noop}>
        <SignIn onCreateAccount={noop} onForgotPassword={noop} onNeedsCode={noop} />
      </AuthScene>
    </AuthProvider>,
  );
  await screen.findByRole('heading', { name: 'Welcome back' });
}

const inputs = () => [...document.querySelectorAll('form input')] as HTMLInputElement[];

beforeEach(() => {
  keyboard.open = false;
});

describe('sign up sheet: fields and keyboard', () => {
  it('asks for Email, Password, First name in that order with the right keyboards', async () => {
    await renderSignUp();
    const [email, password, name] = inputs();
    expect(inputs()).toHaveLength(3);
    expect(email).toBe(screen.getByLabelText('Email'));
    expect(password).toBe(screen.getByLabelText('Password'));
    expect(name).toBe(screen.getByLabelText('First name'));

    expect(email).toHaveAttribute('type', 'email');
    expect(email).toHaveAttribute('autocapitalize', 'off');
    expect(email).toHaveAttribute('autocomplete', 'email');
    expect(email).toHaveAttribute('enterkeyhint', 'next');
    expect(password).toHaveAttribute('type', 'password');
    expect(password).toHaveAttribute('autocomplete', 'new-password');
    expect(password).toHaveAttribute('enterkeyhint', 'next');
    expect(name).toHaveAttribute('autocapitalize', 'words');
    expect(name).toHaveAttribute('autocomplete', 'given-name');
    expect(name).toHaveAttribute('enterkeyhint', 'done');
  });

  it('keeps every field a fixed 56 px box, focused or not', async () => {
    await renderSignUp();
    for (const input of inputs()) {
      fireEvent.focus(input);
      expect(input).toHaveClass('h-14');
      expect(input.className).not.toMatch(/min-h/);
    }
  });

  it('Next walks Email, Password, First name; Done on the last submits', async () => {
    await renderSignUp();
    const [email, password, name] = inputs();
    email.focus();
    fireEvent.keyDown(email, { key: 'Enter' });
    expect(document.activeElement).toBe(password);
    fireEvent.keyDown(password, { key: 'Enter' });
    expect(document.activeElement).toBe(name);
    // Done on First name submits the form: empty fields show their messages.
    fireEvent.submit(name.closest('form')!);
    expect(await screen.findByText('Please enter your email address.')).toBeInTheDocument();
    expect(screen.getByText('Please tell us your first name.')).toBeInTheDocument();
  });

  it('shows the strength bar and the 8 character guide under the password', async () => {
    await renderSignUp();
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('At least 8 characters');
    expect(screen.getByTestId('strength-bar')).toHaveAttribute('data-score', '0');
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Dewdrop5' } });
    expect(screen.getByTestId('strength-bar')).toHaveAttribute('data-score', '3');
  });

  it('with the keyboard closed: the terms line under the button, the button in the flow', async () => {
    await renderSignUp();
    expect(screen.getByTestId('terms-line')).toHaveTextContent(
      'By creating an account you agree to our Terms of Use and Privacy Policy.',
    );
    expect(screen.queryByTestId('legal-line')).toBeNull();
    expect(screen.getByTestId('pinned-action')).not.toHaveAttribute('data-pinned');
    expect(screen.getByText('Two minutes to your first routine')).toBeInTheDocument();
  });

  it('with the keyboard open: button pinned above it, subtext hidden, terms line kept below', async () => {
    keyboard.open = true;
    await renderSignUp();
    const pinned = screen.getByTestId('pinned-action');
    expect(pinned).toHaveAttribute('data-pinned', 'true');
    expect(pinned).toHaveClass('sticky', 'bottom-0');
    expect(pinned).toContainElement(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByTestId('terms-line')).toBeInTheDocument();
    expect(screen.queryByText('Two minutes to your first routine')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(screen.getByTestId('auth-scene')).toHaveAttribute('data-keyboard', 'open');
  });

  it('swaps the arrow for a spinner while creating the account', async () => {
    let finish: (v: { needsCode: boolean }) => void = () => {};
    await renderSignUp(() => new Promise((resolve) => (finish = resolve)));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'wanjiru@email.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'dewdrops1' } });
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Wanjiru' } });
    expect(screen.getByTestId('pill-arrow')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    const button = await screen.findByRole('button', { name: 'Create account' });
    expect(await screen.findByTestId('pill-spinner')).toBeInTheDocument();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeDisabled();
    await act(async () => finish({ needsCode: true }));
  });
});

describe('sign in sheet', () => {
  it('asks for Email then Password, with Forgot password under it and Go on the password', async () => {
    await renderSignIn();
    const [email, password] = inputs();
    expect(inputs()).toHaveLength(2);
    expect(email).toHaveAttribute('type', 'email');
    expect(password).toHaveAttribute('autocomplete', 'current-password');
    expect(password).toHaveAttribute('enterkeyhint', 'go');
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeInTheDocument();
    email.focus();
    fireEvent.keyDown(email, { key: 'Enter' });
    expect(document.activeElement).toBe(password);
    expect(screen.getByText('Pick up where you left off')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeInTheDocument();
  });
});

describe('terms line (task 1.11)', () => {
  it.each([
    ['Terms of Use', 'terms'],
    ['Privacy Policy', 'privacy'],
  ])('Sign up: %s opens in a sheet and what she typed stays', async (link, doc) => {
    await renderSignUp();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'njeri@example.test' } });
    fireEvent.click(within(screen.getByTestId('terms-line')).getByRole('button', { name: link }));
    const sheet = await screen.findByRole('dialog', { name: link });
    expect(within(sheet).getByTestId(`legal-sheet-${doc}`)).toHaveTextContent(
      'Draft, final text coming.',
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText('Email')).toHaveValue('njeri@example.test');
  });

  it('Sign in: the same line sits under Continue with Google', async () => {
    await renderSignIn();
    const line = screen.getByTestId('terms-line');
    expect(line).toHaveTextContent(
      'By creating an account you agree to our Terms of Use and Privacy Policy.',
    );
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'amara@example.test' } });
    fireEvent.click(within(line).getByRole('button', { name: 'Terms of Use' }));
    expect(await screen.findByRole('dialog', { name: 'Terms of Use' })).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue('amara@example.test');
  });
});
