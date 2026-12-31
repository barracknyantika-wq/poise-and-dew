import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { markSplashShown } from '../app/splash';
import { HEADLINES } from '../auth/scene';
import { DEMO_MEMBER, FAKE_PAYSTACK_MESSAGE } from '../auth/fakeApi';
import { testServices } from '../test/services';

beforeEach(() => {
  markSplashShown();
  window.history.replaceState(null, '', '/?screen=delete_account');
});

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const deleteButton = () => screen.getByRole('button', { name: 'Delete my account' });
const title = () => screen.findByRole('heading', { name: 'Delete your account' });

function open() {
  const t = testServices({ signedInAs: DEMO_MEMBER });
  render(<App services={t.services} />);
  return t;
}

async function confirmWithPassword(password = DEMO_MEMBER.password) {
  type('Type DELETE to confirm', 'DELETE');
  type('Your password', password);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
}

describe('delete account', () => {
  it('is reached from Me, then Account', async () => {
    window.history.replaceState(null, '', '/?screen=me');
    open();
    fireEvent.click(await screen.findByRole('button', { name: /^Account/ }));
    expect(await screen.findByText(DEMO_MEMBER.email)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Delete my account/ }));
    expect(await title()).toBeInTheDocument();
  });

  it('lists what will be removed and keeps Delete off until both steps are done', async () => {
    open();
    await title();
    expect(screen.getByText('Care appointments and consents')).toBeInTheDocument();
    expect(screen.getByText('Lounge posts and replies')).toBeInTheDocument();
    expect(deleteButton()).toBeDisabled();

    type('Type DELETE to confirm', 'delete');
    expect(screen.queryByLabelText('Your password')).toBeNull();
    expect(deleteButton()).toBeDisabled();

    type('Type DELETE to confirm', 'DELETE');
    expect(deleteButton()).toBeDisabled();
    type('Your password', DEMO_MEMBER.password);
    expect(deleteButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText("Thank you, that's confirmed.")).toBeInTheDocument();
    expect(deleteButton()).toBeEnabled();
  });

  it('Cancel goes back to Account and deletes nothing', async () => {
    const { api } = open();
    await title();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'Account and privacy' })).toBeInTheDocument();
    expect(api.deleted).toEqual([]);
  });

  it('explains a wrong password calmly', async () => {
    open();
    await title();
    await confirmWithPassword('not-my-password');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That email and password do not match',
    );
    expect(deleteButton()).toBeDisabled();
  });

  it('stops and explains when the subscription cannot be cancelled', async () => {
    const { api } = open();
    api.failDeletion('paystack');
    await title();
    await confirmWithPassword();
    await screen.findByText("Thank you, that's confirmed.");
    fireEvent.click(deleteButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(FAKE_PAYSTACK_MESSAGE);
    expect(api.deleted).toEqual([]);
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });

  it('deletes her account and lands on Welcome with a reference', async () => {
    const { api, store } = open();
    await title();
    await confirmWithPassword();
    await screen.findByText("Thank you, that's confirmed.");
    fireEvent.click(deleteButton());
    expect(await screen.findByRole('heading', { name: HEADLINES.welcome })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /Your account has been deleted\. Reference [A-Z0-9-]+\./,
    );
    expect(api.deleted).toEqual([DEMO_MEMBER.id]);
    expect(await store.getItem('pnd.fake.session')).toBeNull();
  });

  it('works with an emailed code instead of a password', async () => {
    const { api } = open();
    await title();
    type('Type DELETE to confirm', 'DELETE');
    fireEvent.click(screen.getByRole('tab', { name: 'Email code' }));
    fireEvent.click(screen.getByRole('button', { name: 'Email me a code' }));
    const first = await screen.findByLabelText('Digit 1 of 6');
    expect(api.confirmCodes).toEqual([DEMO_MEMBER.email]);
    fireEvent.paste(first, { clipboardData: { getData: () => '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await screen.findByText("Thank you, that's confirmed.");
    fireEvent.click(deleteButton());
    expect(await screen.findByRole('heading', { name: HEADLINES.welcome })).toBeInTheDocument();
    expect(api.deleted).toEqual([DEMO_MEMBER.id]);
  });
});
