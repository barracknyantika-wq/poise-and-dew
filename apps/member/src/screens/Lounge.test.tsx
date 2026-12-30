import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import { markSplashShown } from '../app/splash';
import { DEMO_MEMBER } from '../auth/fakeApi';
import type { LoungeAccess } from '../lounge/api';
import { LOUNGE_PRESETS } from '../lounge/fakeApi';
import { testServices } from '../test/services';

beforeEach(() => {
  markSplashShown();
  window.history.replaceState(null, '', '/?screen=lounge');
});

function open(access: LoungeAccess) {
  const t = testServices({ signedInAs: DEMO_MEMBER, loungeAccess: access });
  render(<App services={t.services} />);
  return t;
}
const heading = (name: string | RegExp) => screen.findByRole('heading', { name });
const careTab = () => screen.getByRole('tab', { name: /Care/ });

describe('Community Lounge gate', () => {
  it('shows "coming soon" while the circles flag is off', async () => {
    open(LOUNGE_PRESETS.off!);
    expect(await heading('Community Lounge is coming soon')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Unlock with Member' })).toBeNull();
  });

  it('locks the Lounge for Essential, with the price placeholder', async () => {
    open(LOUNGE_PRESETS.essential!);
    expect(await heading('Community Lounge is for Members')).toBeInTheDocument();
    expect(screen.getByText('Circles matched to your profile')).toBeInTheDocument();
    expect(screen.getByText('Ask for help and share what worked')).toBeInTheDocument();
    expect(screen.getByText('Post under a nickname, never your name')).toBeInTheDocument();
    expect(screen.getByText(/KSh \[PRICE\] a month/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Your nickname')).toBeNull();
  });

  it('"Unlock with Member" opens Membership', async () => {
    open(LOUNGE_PRESETS.essential!);
    fireEvent.click(await screen.findByRole('button', { name: 'Unlock with Member' }));
    expect(await heading(/Membership|plan/i)).toBeInTheDocument();
  });

  it('"Maybe later" goes back to Today', async () => {
    open(LOUNGE_PRESETS.essential!);
    fireEvent.click(await screen.findByRole('button', { name: 'Maybe later' }));
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(await within(nav).findByRole('button', { name: 'Today' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('a paid member picks a nickname and accepts the rules before entering', async () => {
    const { lounge } = open(LOUNGE_PRESETS.join!);
    expect(await heading('Join the Lounge')).toBeInTheDocument();
    const join = screen.getByRole('button', { name: 'Join the Lounge' });
    expect(join).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Your nickname'), { target: { value: 'AloeAmara' } });
    expect(join).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: /community rules/ }));
    expect(join).toBeEnabled();
    fireEvent.click(join);

    expect(await heading('Community Lounge')).toBeInTheDocument();
    expect(screen.getByText(/You're in as AloeAmara/)).toBeInTheDocument();
    expect(lounge.access.nickname).toBe('AloeAmara');
    expect(lounge.access.rulesAccepted).toBe(true);
  });

  it('explains a taken nickname calmly and stays on the step', async () => {
    open(LOUNGE_PRESETS.join!);
    await heading('Join the Lounge');
    fireEvent.change(screen.getByLabelText('Your nickname'), { target: { value: 'DewyRose42' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /community rules/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Join the Lounge' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That nickname is taken');
    expect(screen.getByRole('heading', { name: 'Join the Lounge' })).toBeInTheDocument();
  });

  it('Shuffle offers new valid nicknames', async () => {
    open(LOUNGE_PRESETS.join!);
    await heading('Join the Lounge');
    fireEvent.click(screen.getByRole('button', { name: 'Shuffle' }));
    expect((screen.getByLabelText('Your nickname') as HTMLInputElement).value).toMatch(
      /^[A-Za-z]+\d{1,2}$/,
    );
  });

  it('shows a calm message when offline', async () => {
    const t = testServices({ signedInAs: DEMO_MEMBER, loungeAccess: LOUNGE_PRESETS.member });
    t.lounge.setOffline(true);
    render(<App services={t.services} />);
    expect(await screen.findByText(/You seem to be offline/)).toBeInTheDocument();
  });
});

describe('Care inside the Lounge', () => {
  it('is part of Pro for Member plans', async () => {
    open(LOUNGE_PRESETS.member!);
    await screen.findByRole('tab', { name: /Care/ });
    expect(careTab()).toHaveTextContent('Pro');
    fireEvent.click(careTab());
    expect(await heading('Care is part of Pro')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Upgrade to Pro' }));
    expect(await heading(/Membership|plan/i)).toBeInTheDocument();
  });

  it('asks Pro members for explicit consent before first use', async () => {
    const { lounge } = open(LOUNGE_PRESETS.consent!);
    await screen.findByRole('tab', { name: /Care/ });
    fireEvent.click(careTab());
    expect(await heading('Your health details stay yours')).toBeInTheDocument();
    const turnOn = screen.getByRole('button', { name: 'Turn on Care' });
    expect(turnOn).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Care privacy notice/ })).not.toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: /Care privacy notice/ }));
    fireEvent.click(turnOn);
    expect(await heading('Your Care appointments will live here')).toBeInTheDocument();
    expect(lounge.access.careConsent).toBe(true);
  });

  it('"Not now" leaves consent untouched', async () => {
    const { lounge } = open(LOUNGE_PRESETS.consent!);
    await screen.findByRole('tab', { name: /Care/ });
    fireEvent.click(careTab());
    fireEvent.click(await screen.findByRole('button', { name: 'Not now' }));
    expect(await screen.findByText(/Your circles are on their way/)).toBeInTheDocument();
    expect(lounge.access.careConsent).toBe(false);
  });

  it('opens straight in for Pro with consent', async () => {
    open(LOUNGE_PRESETS.pro!);
    await screen.findByRole('tab', { name: /Care/ });
    expect(careTab()).not.toHaveTextContent('Pro');
    fireEvent.click(careTab());
    expect(await heading('Your Care appointments will live here')).toBeInTheDocument();
  });

  it('says Care is coming soon while the care flag is off', async () => {
    open({ ...LOUNGE_PRESETS.pro!, careFlag: false, canAddCare: false });
    await screen.findByRole('tab', { name: /Care/ });
    fireEvent.click(careTab());
    expect(await heading('Care is coming soon')).toBeInTheDocument();
  });
});
