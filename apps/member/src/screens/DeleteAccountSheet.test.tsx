import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { markSplashShown } from '../app/splash';
import { HEADLINES } from '../auth/scene';
import { DEMO_MEMBER, FAKE_PAYSTACK_MESSAGE } from '../auth/fakeApi';
import { testServices } from '../test/services';

beforeEach(() => {
  markSplashShown();
  window.history.replaceState(null, '', '/?screen=account');
});

async function openSheet() {
  const t = testServices({ signedInAs: DEMO_MEMBER });
  render(<App services={t.services} />);
  await screen.findByRole('heading', { level: 1, name: 'Account and privacy' });
  fireEvent.click(screen.getByRole('button', { name: /Delete my account/ }));
  const sheet = await screen.findByRole('dialog', { name: 'Delete your account?' });
  return { ...t, sheet };
}

function submit(sheet: HTMLElement, password = DEMO_MEMBER.password) {
  fireEvent.change(within(sheet).getByLabelText('Your password'), {
    target: { value: password },
  });
  fireEvent.click(within(sheet).getByRole('button', { name: 'Delete my account' }));
}

describe('delete account sheet (task 1.10)', () => {
  it('says what happens, asks for her password and hides the nav', async () => {
    const { sheet } = await openSheet();
    expect(within(sheet).getByText(/plan is cancelled first/)).toBeInTheDocument();
    expect(within(sheet).getByText(/are deleted/)).toBeInTheDocument();
    expect(within(sheet).getByText('This cannot be undone.')).toBeInTheDocument();
    expect(
      within(sheet).getByText('You need to have signed in within the last 10 minutes.'),
    ).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Delete my account' })).toBeDisabled();
    expect(document.querySelector('nav')).toHaveAttribute('data-hidden', 'true');
  });

  it('Keep my account closes the sheet and deletes nothing', async () => {
    const { api, sheet } = await openSheet();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Keep my account' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(api.deleted).toEqual([]);
    expect(document.querySelector('nav')).toHaveAttribute('data-hidden', 'false');
  });

  it('explains a wrong password calmly and stays signed in', async () => {
    const { api, sheet } = await openSheet();
    submit(sheet, 'not-my-password');
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'That email and password do not match',
    );
    expect(api.deleted).toEqual([]);
  });

  it('keeps her signed in with a clear message when the delete service is not available', async () => {
    const { api, sheet, store } = await openSheet();
    api.failDeletion('unavailable');
    submit(sheet);
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'Nothing was deleted. Please try again in a few minutes, or contact support.',
    );
    expect(api.deleted).toEqual([]);
    expect(await store.getItem('pnd.fake.session')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Account and privacy' })).toBeVisible();
  });

  it('stops and explains when the plan cannot be cancelled', async () => {
    const { api, sheet } = await openSheet();
    api.failDeletion('paystack');
    submit(sheet);
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(FAKE_PAYSTACK_MESSAGE);
    expect(api.deleted).toEqual([]);
  });

  it('deletes her account and lands on Welcome with a reference', async () => {
    const { api, sheet, store } = await openSheet();
    submit(sheet);
    expect(await screen.findByRole('heading', { name: HEADLINES.welcome })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /Your account has been deleted\. Reference [A-Z0-9-]+\./,
    );
    expect(api.deleted).toEqual([DEMO_MEMBER.id]);
    expect(await store.getItem('pnd.fake.session')).toBeNull();
  });
});
