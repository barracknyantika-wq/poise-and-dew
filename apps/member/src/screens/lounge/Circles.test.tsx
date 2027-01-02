import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../../App';
import { markSplashShown } from '../../app/splash';
import { DEMO_MEMBER } from '../../auth/fakeApi';
import { LoungeProvider } from '../../lounge/LoungeProvider';
import { createFakeLoungeApi, FAKE_LOUNGE_PHOTOS, LOUNGE_PRESETS } from '../../lounge/fakeApi';
import { testServices } from '../../test/services';
import { LoungeAvatar } from './LoungeAvatar';

beforeEach(() => {
  markSplashShown();
  window.history.replaceState(null, '', '/?screen=lounge&now=2026-12-22T11:30:00%2B03:00');
});

function openLounge() {
  const t = testServices({ signedInAs: DEMO_MEMBER, loungeAccess: LOUNGE_PRESETS.member });
  render(<App services={t.services} />);
  return t;
}

async function openHair() {
  fireEvent.click(await screen.findByRole('button', { name: 'Open Hair' }));
  await screen.findByRole('region', { name: 'Hair circle' });
  await waitFor(() => expect(screen.getAllByTestId('lounge-post')).toHaveLength(4));
  // Nicknames come from lounge_authors, a moment after the posts.
  await screen.findByText('ShineCoils');
}

const post = (nickname: string) =>
  screen.getAllByTestId('lounge-post').find((card) => within(card).queryByText(nickname))!;

describe('LoungeAvatar (task 1.12)', () => {
  const lounge = createFakeLoungeApi(LOUNGE_PRESETS.member);

  it('shows the signed photo with a describing alt text', async () => {
    render(
      <LoungeProvider api={lounge}>
        <LoungeAvatar nickname="ShineCoils" path="m-coils/avatar.jpg" />
      </LoungeProvider>,
    );
    const img = await screen.findByRole('img', { name: 'Photo of ShineCoils' });
    expect(img).toHaveAttribute('src', FAKE_LOUNGE_PHOTOS['m-coils']);
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(screen.getByTestId('lounge-avatar')).toHaveStyle({ width: '32px' });
  });

  it('without a path: a rose chip with the nickname initial, 24 px when dense', () => {
    render(
      <LoungeProvider api={lounge}>
        <LoungeAvatar nickname="dewyMorning" path={null} dense />
      </LoungeProvider>,
    );
    const chip = screen.getByTestId('lounge-avatar');
    expect(chip).toHaveTextContent('D');
    expect(chip).toHaveStyle({ width: '24px' });
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('falls back to the initial when the photo link fails', async () => {
    const failing = createFakeLoungeApi(LOUNGE_PRESETS.member);
    failing.failPhotos(true);
    render(
      <LoungeProvider api={failing}>
        <LoungeAvatar nickname="GlowGetter" path="m-glow/avatar.jpg" />
      </LoungeProvider>,
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByTestId('lounge-avatar')).toHaveTextContent('G');
  });
});

describe('Lounge feed (task 1.12, read only)', () => {
  it('lists circles; joined ones open, others offer Join', async () => {
    const { lounge } = openLounge();
    expect(await screen.findByText(/You're in as PetalGlow7/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Join Skin' }));
    expect(await screen.findByRole('button', { name: 'Open Skin' })).toBeInTheDocument();
    expect((await lounge.listCircles()).find((c) => c.slug === 'skin')?.joined).toBe(true);
  });

  it('shows photos next to nicknames where allowed, and initials elsewhere', async () => {
    openLounge();
    await openHair();
    await waitFor(() =>
      expect(within(post('ShineCoils')).getByRole('img')).toHaveAccessibleName(
        'Photo of ShineCoils',
      ),
    );
    expect(within(post('GlowGetter')).getByRole('img')).toHaveAccessibleName('Photo of GlowGetter');
    expect(within(post('DewyMorning')).queryByRole('img')).toBeNull();
    expect(within(post('DewyMorning')).getByTestId('lounge-avatar')).toHaveTextContent('D');
    expect(within(post('AloeVera22')).getByTestId('lounge-avatar')).toHaveTextContent('A');
    expect(within(post('ShineCoils')).getByText(/2 h ago/)).toBeInTheDocument();
    expect(within(post('ShineCoils')).getByText('2 replies')).toBeInTheDocument();
  });

  it('opens a post with its replies, dense avatars on replies', async () => {
    openLounge();
    await openHair();
    fireEvent.click(within(post('ShineCoils')).getByText(/Wash day tip/));
    const detail = await screen.findByTestId('post-detail');
    expect(within(detail).getByText(/LOC method/)).toBeInTheDocument();
    await screen.findByText('NailedItNia');
    const replies = screen.getAllByTestId('lounge-reply');
    expect(replies).toHaveLength(2);
    await waitFor(() =>
      expect(within(replies[0]!).getByRole('img')).toHaveAccessibleName('Photo of NailedItNia'),
    );
    expect(within(replies[0]!).getByTestId('lounge-avatar')).toHaveStyle({ width: '24px' });
    expect(within(replies[1]!).getByTestId('lounge-avatar')).toHaveTextContent('D');
    fireEvent.click(screen.getByRole('button', { name: 'Back to Hair' }));
    expect(await screen.findByRole('region', { name: 'Hair circle' })).toBeInTheDocument();
  });

  it('reports a profile photo from the author menu; the photo hides at once', async () => {
    const { lounge } = openLounge();
    await openHair();
    await waitFor(() => expect(within(post('ShineCoils')).getByRole('img')).toBeInTheDocument());

    // A member with no visible photo has no "Report profile photo".
    fireEvent.click(screen.getByRole('button', { name: 'Options for DewyMorning' }));
    let menu = await screen.findByRole('dialog', { name: 'Options' });
    expect(within(menu).getByRole('button', { name: 'Report post' })).toBeInTheDocument();
    expect(within(menu).queryByRole('button', { name: 'Report profile photo' })).toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Options for ShineCoils' }));
    menu = await screen.findByRole('dialog', { name: 'Options' });
    fireEvent.click(within(menu).getByRole('button', { name: 'Report profile photo' }));
    const sheet = await screen.findByRole('dialog', { name: 'Report profile photo' });
    const send = within(sheet).getByRole('button', { name: 'Send report' });
    expect(send).toBeDisabled();
    fireEvent.click(within(sheet).getByRole('radio', { name: 'Nudity or sexual content' }));
    fireEvent.click(send);

    expect(await screen.findByText(/We will look at it within 24 hours/)).toBeInTheDocument();
    expect(lounge.reports).toEqual([
      { target: 'profile_photo', targetId: 'm-coils', reason: 'sexual' },
    ]);
    await waitFor(() => expect(within(post('ShineCoils')).queryByRole('img')).toBeNull());
    expect(within(post('ShineCoils')).getByTestId('lounge-avatar')).toHaveTextContent('S');
  });

  it('blocking a member hides her posts and photo, like a report', async () => {
    const { lounge } = openLounge();
    await openHair();
    fireEvent.click(await screen.findByRole('button', { name: 'Options for GlowGetter' }));
    const menu = await screen.findByRole('dialog', { name: 'Options' });
    fireEvent.click(within(menu).getByRole('button', { name: 'Block GlowGetter' }));
    const confirm = await screen.findByRole('dialog', { name: 'Block GlowGetter?' });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Block' }));
    await waitFor(() => expect(screen.getAllByTestId('lounge-post')).toHaveLength(3));
    expect(screen.queryByText('GlowGetter')).toBeNull();
    expect(lounge.blocked.has('m-glow')).toBe(true);
  });
});
