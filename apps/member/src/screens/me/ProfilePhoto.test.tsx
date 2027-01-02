import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../../App';
import { markSplashShown } from '../../app/splash';
import { DEMO_MEMBER } from '../../auth/fakeApi';
import { FAKE_PHOTO_URL } from '../../avatar/fakeApi';
import { HIDDEN_NOTICE, PHOTO_RULES, REMOVED_NOTICE } from './photoCopy';
import { EMPTY_ANSWERS } from '../../survey/api';
import { testServices } from '../../test/services';

const JPEG_HEAD = [0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1];
const file = (head: number[] | string, name: string, type: string, size = 4096) => {
  const bytes = new Uint8Array(size);
  const start = typeof head === 'string' ? [...head].map((c) => c.charCodeAt(0)) : head;
  bytes.set(start);
  return new File([bytes], name, { type });
};

const drawn: unknown[][] = [];
const canvases: Array<{ width: number; height: number }> = [];
let bitmap: { width: number; height: number } | 'broken' = { width: 1200, height: 900 };

beforeEach(() => {
  markSplashShown();
  window.history.replaceState(null, '', '/?screen=me');
  drawn.length = 0;
  canvases.length = 0;
  bitmap = { width: 1200, height: 900 };
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => {
      if (bitmap === 'broken') throw new Error('cannot decode');
      return { ...bitmap, close: () => undefined };
    }),
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    canvases.push(this);
    return {
      fillStyle: '',
      fillRect: () => undefined,
      drawImage: (...args: unknown[]) => drawn.push(args),
    } as unknown as CanvasRenderingContext2D;
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback, type) => {
    callback(new Blob([new Uint8Array(48_000)], { type: type ?? 'image/png' }));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function openMe(options: Parameters<typeof testServices>[0] = {}) {
  const t = testServices({ signedInAs: DEMO_MEMBER, ...options });
  render(<App services={t.services} />);
  const photoButton = await screen.findByRole('button', { name: /profile photo/ });
  return { ...t, photoButton };
}

async function openSheet(photoButton: HTMLElement) {
  fireEvent.click(photoButton);
  return screen.findByRole('dialog', { name: 'Profile photo' });
}

const pick = (input: 'gallery' | 'camera', f: File) =>
  fireEvent.change(screen.getByTestId(`photo-${input}-input`), { target: { files: [f] } });

describe('profile photo (task 1.11)', () => {
  it('shows the monogram with a camera badge, and a sheet with two ways to add a photo', async () => {
    const { photoButton } = await openMe();
    expect(photoButton).toHaveAccessibleName('Add a profile photo');
    expect(within(photoButton).getByTestId('camera-badge')).toBeInTheDocument();
    expect(within(photoButton).queryByRole('img', { hidden: true })).toBeNull();
    const sheet = await openSheet(photoButton);
    expect(within(sheet).getByRole('button', { name: 'Take a photo' })).toBeEnabled();
    expect(within(sheet).getByRole('button', { name: 'Choose from gallery' })).toBeEnabled();
    expect(within(sheet).queryByRole('button', { name: 'Remove photo' })).toBeNull();
    // The floating nav steps aside for the sheet.
    expect(document.querySelector('nav')).toHaveAttribute('data-hidden', 'true');
  });

  it('the inputs take only JPEG, PNG and WebP, and Take a photo uses the camera', async () => {
    await openMe();
    const camera = screen.getByTestId('photo-camera-input');
    const gallery = screen.getByTestId('photo-gallery-input');
    expect(camera).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
    expect(camera).toHaveAttribute('capture', 'user');
    expect(gallery).toHaveAttribute('accept', 'image/jpeg,image/png,image/webp');
    expect(gallery).not.toHaveAttribute('capture');
  });

  it('asks her to accept the picture rules first; Cancel opens nothing and saves nothing', async () => {
    const { photoButton, avatar } = await openMe();
    const clicks = vi.spyOn(HTMLInputElement.prototype, 'click');
    const sheet = await openSheet(photoButton);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Choose from gallery' }));

    const rules = await screen.findByRole('dialog', { name: 'Profile picture rules' });
    for (const rule of PHOTO_RULES) expect(within(rules).getByText(rule)).toBeInTheDocument();
    expect(within(rules).queryByRole('checkbox')).toBeNull(); // nothing pre-ticked
    expect(rules.querySelectorAll('li')).toHaveLength(3);
    // The full rules are one tap away, and the card comes back after.
    fireEvent.click(within(rules).getByRole('button', { name: 'Full rules in the Terms' }));
    expect(await screen.findByTestId('legal-sheet-terms')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    await screen.findByRole('dialog', { name: 'Profile picture rules' });
    fireEvent.click(within(rules).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(clicks).not.toHaveBeenCalled();
    expect(avatar.rules).toBe(false);

    fireEvent.click(photoButton);
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Profile photo' })).getByRole('button', {
        name: 'Take a photo',
      }),
    );
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Profile picture rules' })).getByRole(
        'button',
        { name: 'I agree' },
      ),
    );
    await waitFor(() => expect(avatar.rules).toBe(true));
    await waitFor(() => expect(clicks).toHaveBeenCalledTimes(1));
    expect(clicks.mock.instances[0]).toBe(screen.getByTestId('photo-camera-input'));
    expect(avatar.uploads).toEqual([]);
  });

  it('refuses a file by its bytes, not its name: a GIF called photo.jpg', async () => {
    const { avatar } = await openMe({ photoRules: true });
    pick('gallery', file('GIF89a', 'photo.jpg', 'image/jpeg'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Please choose a JPEG, PNG or WebP photo (E2).',
    );
    expect(screen.queryByRole('dialog', { name: 'Crop your photo' })).toBeNull();
    expect(avatar.uploads).toEqual([]);
  });

  it('refuses an SVG and a renamed program', async () => {
    await openMe({ photoRules: true });
    pick('gallery', file('<svg xmlns="http://www.w3.org/2000/svg">', 'me.png', 'image/png'));
    expect(await screen.findByRole('alert')).toHaveTextContent('JPEG, PNG or WebP');
    pick('gallery', file('MZ', 'me.jpg', 'image/jpeg'));
    expect(await screen.findByRole('alert')).toHaveTextContent('JPEG, PNG or WebP');
  });

  it('refuses a photo over 10 MB, one under 200 px, and one that will not decode', async () => {
    await openMe({ photoRules: true });
    pick('gallery', file(JPEG_HEAD, 'big.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That photo is too large. Choose one under 10 MB (E2).',
    );
    bitmap = { width: 150, height: 150 };
    pick('gallery', file(JPEG_HEAD, 'small.jpg', 'image/jpeg'));
    expect(await screen.findByText(/too small/)).toBeInTheDocument();
    bitmap = 'broken';
    pick('gallery', file(JPEG_HEAD, 'broken.jpg', 'image/jpeg'));
    expect(
      await screen.findByText('We could not open that photo. Please choose another one (E2).'),
    ).toBeInTheDocument();
  });

  it('crops to a 512 x 512 JPEG, uploads it, and shows it on Me and Today', async () => {
    const { avatar } = await openMe({ photoRules: true });
    pick('camera', file(JPEG_HEAD, 'IMG_0001.jpg', 'image/jpeg'));
    const crop = await screen.findByRole('dialog', { name: 'Crop your photo' });
    await waitFor(() =>
      expect(document.querySelector('nav')).toHaveAttribute('data-hidden', 'true'),
    );
    fireEvent.change(within(crop).getByRole('slider'), { target: { value: '2' } });
    fireEvent.click(within(crop).getByRole('button', { name: 'Use photo' }));

    await waitFor(() => expect(avatar.uploads).toHaveLength(1));
    expect(avatar.uploads[0].type).toBe('image/jpeg');
    expect(canvases.at(-1)).toMatchObject({ width: 512, height: 512 });
    // Source square of a 1200 x 900 photo at zoom 2 (450 px), drawn to 0, 0, 512, 512.
    expect(drawn.at(-1)?.slice(1)).toEqual([375, 225, 450, 450, 0, 0, 512, 512]);
    expect(HTMLCanvasElement.prototype.toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      'image/jpeg',
      0.85,
    );

    const button = await screen.findByRole('button', { name: 'Change profile photo' });
    await waitFor(() => expect(button.querySelector('img')).toHaveAttribute('src', FAKE_PHOTO_URL));
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    await waitFor(() =>
      expect(screen.getByTestId('today-avatar').querySelector('img')).toHaveAttribute(
        'src',
        FAKE_PHOTO_URL,
      ),
    );
  });

  it('a failed upload explains and keeps her old photo', async () => {
    const { avatar, photoButton } = await openMe({ photoRules: true, avatar: 'active' });
    await waitFor(() => expect(photoButton.querySelector('img')).not.toBeNull());
    avatar.failNextUpload();
    pick('gallery', file(JPEG_HEAD, 'new.jpg', 'image/jpeg'));
    const crop = await screen.findByRole('dialog', { name: 'Crop your photo' });
    fireEvent.click(within(crop).getByRole('button', { name: 'Use photo' }));
    expect(await within(crop).findByRole('alert')).toHaveTextContent('Your old photo is unchanged');
    expect(avatar.state.status).toBe('active');
    fireEvent.click(within(crop).getByRole('button', { name: 'Cancel' }));
    expect(
      screen.getByRole('button', { name: 'Change profile photo' }).querySelector('img'),
    ).toHaveAttribute('src', FAKE_PHOTO_URL);
  });

  it('refuses a sixth change in 24 hours', async () => {
    const recent = [1, 2, 3, 4, 5].map((h) => new Date(Date.now() - h * 3_600_000).toISOString());
    const { photoButton } = await openMe({ photoRules: true, recentPhotoChanges: recent });
    const sheet = await openSheet(photoButton);
    await waitFor(() =>
      expect(within(sheet).getByRole('button', { name: 'Take a photo' })).toBeDisabled(),
    );
    expect(within(sheet).getByRole('button', { name: 'Choose from gallery' })).toBeDisabled();
    expect(
      within(sheet).getByText('You have changed your photo 5 times today. Try again tomorrow.'),
    ).toBeInTheDocument();
  });

  it('Remove photo deletes it and brings the monogram back', async () => {
    const { avatar, photoButton } = await openMe({ avatar: 'active' });
    await waitFor(() => expect(photoButton.querySelector('img')).not.toBeNull());
    const sheet = await openSheet(photoButton);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Remove photo' }));
    await waitFor(() => expect(avatar.state.status).toBe('none'));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Add a profile photo' }).querySelector('img'),
      ).toBeNull(),
    );
  });

  it('after a moderator removed it: a calm notice and the monogram', async () => {
    const { photoButton } = await openMe({ avatar: 'removed' });
    expect(await screen.findByText(REMOVED_NOTICE)).toBeInTheDocument();
    expect(photoButton.querySelector('img')).toBeNull();
  });

  it('falls back to the monogram when the photo cannot be fetched', async () => {
    const t = testServices({ signedInAs: DEMO_MEMBER, avatar: 'active' });
    t.avatar.failSignedUrl(true);
    render(<App services={t.services} />);
    const button = await screen.findByRole('button', { name: 'Change profile photo' });
    await waitFor(() => expect(button).toHaveTextContent('A'));
    expect(button.querySelector('img')).toBeNull();
  });

  it('agreeing to the rules saves both consents: the picture rules and Lounge visibility', async () => {
    const { photoButton, avatar } = await openMe();
    fireEvent.click(photoButton);
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Profile photo' })).getByRole('button', {
        name: 'Choose from gallery',
      }),
    );
    const rules = await screen.findByRole('dialog', { name: 'Profile picture rules' });
    expect(
      within(rules).getByText('Lounge members can see it. Hide it any time in Me.'),
    ).toBeInTheDocument();
    expect(within(rules).queryByText(/Your photo is private/)).toBeNull();
    fireEvent.click(within(rules).getByRole('button', { name: 'I agree' }));
    await waitFor(() => expect(avatar.rules).toBe(true));
    expect(avatar.publicConsent).toBe(true);
  });

  it('a photo from before the Lounge could see it brings the new rules up once', async () => {
    const t = testServices({
      signedInAs: DEMO_MEMBER,
      avatar: 'active',
      photoRules: true,
      photoPublic: false,
    });
    const first = render(<App services={t.services} />);
    const rules = await screen.findByRole('dialog', { name: 'Profile picture rules' });
    fireEvent.click(within(rules).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(t.avatar.publicConsent).toBe(false);
    first.unmount();

    // Asked once: opening Me again does not ask again (her photo stays out of the Lounge).
    render(<App services={t.services} />);
    await screen.findByRole('button', { name: 'Change profile photo' });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('dialog', { name: 'Profile picture rules' })).toBeNull();
  });

  it('after a hide by reports: a calm notice, and she still sees her own photo', async () => {
    const { photoButton } = await openMe({ avatar: 'hidden' });
    expect(await screen.findByText(HIDDEN_NOTICE)).toBeInTheDocument();
    await waitFor(() => expect(photoButton.querySelector('img')).not.toBeNull());
  });

  it('the onboarding photo step: an upload saves the photo and marks the step seen', async () => {
    window.history.replaceState(null, '', '/');
    const t = testServices({ surveyAnswers: EMPTY_ANSWERS, photoRules: true });
    t.api.members.set('step@example.test', {
      id: 'fake-step',
      email: 'step@example.test',
      password: 'dew-every-day',
      name: 'Zawadi',
      confirmed: true,
      surveyCompleted: false,
      welcomed: true,
      photoStepSeen: false,
      analytics: null,
    });
    await t.api.signIn('step@example.test', 'dew-every-day');
    render(<App services={t.services} />);
    await screen.findByRole('heading', { name: 'Add your photo' });
    pick('gallery', file(JPEG_HEAD, 'me.jpg', 'image/jpeg'));
    const crop = await screen.findByRole('dialog', { name: 'Crop your photo' });
    fireEvent.click(within(crop).getByRole('button', { name: 'Use photo' }));
    expect(await screen.findByRole('heading', { name: 'What is your name?' })).toBeInTheDocument();
    expect(t.avatar.uploads).toHaveLength(1);
    expect(t.api.members.get('step@example.test')?.photoStepSeen).toBe(true);
  });
});
