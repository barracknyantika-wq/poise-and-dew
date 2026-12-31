import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AccountProvider } from '../account/AccountProvider';
import { SEEDED_PLANS, type Plan, type Subscription } from '../account/api';
import { createFakeAccountApi } from '../account/fakeApi';
import { NavChromeProvider } from '../app/NavChrome';
import { Membership } from './Membership';

const NOW = new Date('2026-12-31T10:00:00+03:00');
const priced = (member: number | null, pro: number | null): Plan[] =>
  SEEDED_PLANS.map((p) =>
    p.key === 'member'
      ? { ...p, priceKesMonthly: member }
      : p.key === 'pro'
        ? { ...p, priceKesMonthly: pro }
        : p,
  );

function renderMembership({
  plans = SEEDED_PLANS,
  subscription = null,
}: { plans?: Plan[]; subscription?: Subscription | null } = {}) {
  const api = createFakeAccountApi({ plans, subscription });
  render(
    <AccountProvider api={api}>
      <NavChromeProvider>
        <Membership onBack={() => undefined} now={NOW} />
      </NavChromeProvider>
    </AccountProvider>,
  );
}

const tab = (name: string) => screen.getByRole('tab', { name });
const price = () => screen.getByTestId('plan-price');

describe('Membership (task 1.10)', () => {
  it('switches plans with the segmented control and the button follows', async () => {
    renderMembership({ plans: priced(1500, 3000) });
    await waitFor(() => expect(price()).toHaveTextContent('KSh 1,500 a month'));
    expect(tab('Member')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: 'Choose Member' })).toBeInTheDocument();

    fireEvent.click(tab('Pro'));
    expect(tab('Pro')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('heading', { level: 2, name: 'Pro' })).toBeInTheDocument();
    expect(price()).toHaveTextContent('KSh 3,000 a month');
    expect(screen.getByRole('button', { name: 'Choose Pro' })).toBeInTheDocument();

    fireEvent.click(tab('Essential'));
    expect(price()).toHaveTextContent('Free');
    expect(screen.queryByRole('button', { name: /^Choose/ })).toBeNull();
    // No subscription: Essential is her plan.
    expect(screen.getByText('This is your plan.')).toBeInTheDocument();
  });

  it('shows "Price to be confirmed" when the plans table has no price', async () => {
    renderMembership();
    await waitFor(() => expect(price()).toHaveTextContent('Price to be confirmed'));
    fireEvent.click(tab('Pro'));
    expect(price()).toHaveTextContent('Price to be confirmed');
    expect(screen.queryByText(/KSh/)).toBeNull();
  });

  it('lists features from the plan, with Care dimmed below Pro', async () => {
    renderMembership();
    const list = await screen.findByRole('list', { name: 'What you get' });
    expect(within(list).getByText('Unlimited routine steps')).toBeInTheDocument();
    const care = within(list).getByText('Care appointments, Pro');
    expect(care).toHaveAttribute('data-locked', 'true');

    fireEvent.click(tab('Essential'));
    expect(screen.getByText('Up to 6 routine steps')).toBeInTheDocument();
    expect(screen.getByText('Up to 4 salon visits a month')).toBeInTheDocument();
    expect(screen.getByText('Beauty Trivia, the free set')).toBeInTheDocument();
    expect(screen.getByText('Care appointments, Pro')).toHaveAttribute('data-locked', 'true');

    fireEvent.click(tab('Pro'));
    expect(screen.getByText('Care appointments')).not.toHaveAttribute('data-locked');
    expect(screen.getByText('All of Beauty Trivia')).toBeInTheDocument();
  });

  it('hides Choose on her current plan', async () => {
    renderMembership({
      subscription: {
        planKey: 'member',
        status: 'active',
        currentPeriodEnd: '2027-01-22T09:00:00+03:00',
      },
    });
    expect(await screen.findByText('Your plan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Choose Member' })).toBeNull();
    expect(screen.getByText('This is your plan.')).toBeInTheDocument();
    fireEvent.click(tab('Pro'));
    expect(screen.getByRole('button', { name: 'Choose Pro' })).toBeInTheDocument();
    fireEvent.click(tab('Essential'));
    expect(screen.queryByRole('button', { name: /^Choose/ })).toBeNull();
    expect(screen.getByText('Essential is free, nothing to pay.')).toBeInTheDocument();
  });

  it('shows the notes under the plan', async () => {
    renderMembership();
    expect(await screen.findByText('Pay with M-Pesa or Card')).toBeInTheDocument();
    expect(
      screen.getByText('Monthly, stop any time. We remind you 5, 3 and 0 days before it ends.'),
    ).toBeInTheDocument();
    expect(document.querySelector('[data-todo="stock-photo"]')).not.toBeNull();
  });
});

describe('Checkout sheet (task 1.10, UI only)', () => {
  async function openCheckout(plans = priced(1500, 3000)) {
    renderMembership({ plans });
    fireEvent.click(await screen.findByRole('button', { name: 'Choose Member' }));
    return screen.findByRole('dialog', { name: 'Pay for Member' });
  }

  it('asks for a Kenyan M-Pesa number and explains a wrong one', async () => {
    const sheet = await openCheckout();
    fireEvent.change(within(sheet).getByLabelText('M-Pesa phone number'), {
      target: { value: '0212 345' },
    });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Pay KSh 1,500' }));
    expect(
      await within(sheet).findByText('Please enter a Kenyan number, like 0712 345 678.'),
    ).toBeInTheDocument();
    expect(within(sheet).queryByRole('alert')).toBeNull();
  });

  it('a valid number reaches the stub, which says payments open soon', async () => {
    const sheet = await openCheckout();
    fireEvent.change(within(sheet).getByLabelText('M-Pesa phone number'), {
      target: { value: '0712 345 678' },
    });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Pay KSh 1,500' }));
    expect(
      await within(sheet).findByText('Payments open soon. Nothing was charged.'),
    ).toBeInTheDocument();
  });

  it('Card only hands over to Paystack, with no card fields', async () => {
    const sheet = await openCheckout();
    fireEvent.click(within(sheet).getByRole('tab', { name: 'Card' }));
    expect(within(sheet).queryByRole('textbox')).toBeNull();
    expect(sheet.querySelectorAll('input')).toHaveLength(0);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Continue to Paystack' }));
    expect(
      await within(sheet).findByText('Payments open soon. Nothing was charged.'),
    ).toBeInTheDocument();
    expect(
      within(sheet).getByText(
        'Secure payment by Paystack. Card details are entered on their page, never in this app.',
      ),
    ).toBeInTheDocument();
  });

  it('says "Pay" without a number while the price is not set', async () => {
    const sheet = await openCheckout(SEEDED_PLANS);
    expect(within(sheet).getByRole('button', { name: 'Pay' })).toBeInTheDocument();
  });
});
