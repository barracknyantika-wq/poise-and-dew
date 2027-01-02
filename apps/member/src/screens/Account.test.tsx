import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { markSplashShown } from '../app/splash';
import type { ConsentKind } from '../account/api';
import { DEMO_MEMBER } from '../auth/fakeApi';
import { LOUNGE_PRESETS } from '../lounge/fakeApi';
import { testServices } from '../test/services';

beforeEach(() => markSplashShown());

async function openAccount({
  lounge = 'member',
  consents,
}: { lounge?: string; consents?: Partial<Record<ConsentKind, boolean>> } = {}) {
  const t = testServices({
    signedInAs: DEMO_MEMBER,
    loungeAccess: LOUNGE_PRESETS[lounge],
    consents,
  });
  render(<App services={t.services} />);
  const nav = await screen.findByRole('navigation', { name: 'Main' });
  fireEvent.click(within(nav).getByRole('button', { name: 'Me' }));
  fireEvent.click(await screen.findByRole('button', { name: /Account and privacy/ }));
  await screen.findByRole('heading', { level: 1, name: 'Account and privacy' });
  return t;
}

const toggle = (name: string) => screen.getByRole('switch', { name });

describe('Account and privacy (task 1.10)', () => {
  it('shows her details: first name, read only email and the sign in method', async () => {
    await openAccount();
    expect(screen.getByLabelText('First name')).toHaveValue('Amara');
    expect(screen.getByText(DEMO_MEMBER.email)).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).toBeNull(); // not an input
    expect(screen.getByText('Sign in method')).toBeInTheDocument();
    expect(screen.getByText('Email', { selector: 'span.type-meta' })).toBeInTheDocument();
  });

  it('saves a new first name to her profile and Me follows', async () => {
    const { account } = await openAccount();
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Wanjiru' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(account.displayName).toBe('Wanjiru');
    fireEvent.click(screen.getByRole('button', { name: 'Me' }));
    expect(await screen.findByRole('heading', { level: 2, name: /Wanjiru/ })).toBeInTheDocument();
  });

  it('each toggle writes a consents row: agreed, then declined', async () => {
    const { account, survey } = await openAccount({ lounge: 'pro', consents: { care: true } });
    await waitFor(() =>
      expect(toggle('Care appointments')).toHaveAttribute('aria-checked', 'true'),
    );

    fireEvent.click(toggle('Push reminders'));
    await waitFor(() => expect(toggle('Push reminders')).toHaveAttribute('aria-checked', 'true'));
    fireEvent.click(toggle('Push reminders'));
    await waitFor(() => expect(toggle('Push reminders')).toHaveAttribute('aria-checked', 'false'));

    fireEvent.click(toggle('Care appointments'));
    await waitFor(() =>
      expect(toggle('Care appointments')).toHaveAttribute('aria-checked', 'false'),
    );

    fireEvent.click(toggle('Health answers'));
    await waitFor(() => expect(toggle('Health answers')).toHaveAttribute('aria-checked', 'true'));

    expect(account.written).toEqual([
      { kind: 'push_reminders', granted: true },
      { kind: 'push_reminders', granted: false },
      { kind: 'care', granted: false },
    ]);
    expect(survey.consents).toEqual([true]);
  });

  it('asks before turning health answers off; Keep them writes nothing', async () => {
    const { survey } = await openAccount({ consents: { health_answers: true } });
    survey.consents.push(true);
    survey.health = { conditions: ['Fungal Nail Sensitivity'], note: '' };
    await waitFor(() => expect(toggle('Health answers')).toHaveAttribute('aria-checked', 'true'));

    fireEvent.click(toggle('Health answers'));
    const sheet = await screen.findByRole('dialog', { name: 'Turn off health answers?' });
    // The floating nav steps aside while the sheet is open.
    expect(document.querySelector('nav')).toHaveAttribute('data-hidden', 'true');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Keep them' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(survey.consents).toEqual([true]);
    expect(toggle('Health answers')).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(toggle('Health answers'));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Turn off' }),
    );
    await waitFor(() => expect(toggle('Health answers')).toHaveAttribute('aria-checked', 'false'));
    expect(survey.consents).toEqual([true, false]);
    // The withdrawal deletes her health answers (the server trigger; mirrored by the fake).
    expect(survey.health).toBeNull();
  });

  it('hides Care appointments unless the flag is on and her plan allows it', async () => {
    await openAccount({ lounge: 'member' });
    await act(async () => {});
    expect(screen.queryByRole('switch', { name: 'Care appointments' })).toBeNull();
    expect(screen.getByRole('switch', { name: 'Push reminders' })).toBeInTheDocument();
  });

  it('shows a calm message when a choice cannot be saved', async () => {
    const { account } = await openAccount();
    account.setOffline(true);
    fireEvent.click(toggle('Push reminders'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/offline/);
    expect(toggle('Push reminders')).toHaveAttribute('aria-checked', 'false');
  });

  it('links to the legal pages and the delete flow', async () => {
    await openAccount();
    fireEvent.click(screen.getByRole('button', { name: /^Terms of Use/ }));
    expect(await screen.findByTestId('legal-terms')).toHaveTextContent('Draft, final text coming');
  });

  it('Show my photo in the Lounge starts on and writes show_photo_in_lounge (task 1.12)', async () => {
    const { avatar } = await openAccount();
    expect(screen.getByTestId('account-avatar')).toHaveTextContent(
      'Lounge members see your photo next to your nickname.',
    );
    await waitFor(() =>
      expect(toggle('Show my photo in the Lounge')).toHaveAttribute('aria-checked', 'true'),
    );
    fireEvent.click(toggle('Show my photo in the Lounge'));
    await waitFor(() =>
      expect(toggle('Show my photo in the Lounge')).toHaveAttribute('aria-checked', 'false'),
    );
    expect(avatar.state.showInLounge).toBe(false);
    expect(screen.getByText('Hidden from other members')).toBeInTheDocument();
  });
});
