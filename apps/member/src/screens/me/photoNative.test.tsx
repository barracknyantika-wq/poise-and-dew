// Task 1.14: on the phone the Camera plugin takes and picks the photo. The plugin is mocked and
// the native source forced; the checks, crop and upload after it are the real ones.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../../App';
import { markSplashShown } from '../../app/splash';
import { DEMO_MEMBER } from '../../auth/fakeApi';
import { PHOTO_CODE_TEXT } from '../../avatar/photoErrors';
import { testServices } from '../../test/services';

const camera = vi.hoisted(() => ({
  checkPermissions: vi.fn(),
  takePhoto: vi.fn(),
  chooseFromGallery: vi.fn(),
}));

vi.mock('@capacitor/camera', () => ({
  Camera: camera,
  MediaTypeSelection: { Photo: 0, Video: 1, All: 2 },
}));

vi.mock('../../avatar/capture', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../avatar/capture')>();
  return { ...actual, defaultPhotoSource: () => actual.nativePhotoSource() };
});

const JPEG = new Uint8Array(4096);
JPEG.set([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

// jsdom's Blob does not survive a real Response, so the fetch stub answers with the Blob itself.
const reply = (blob: Blob) => ({ ok: true, blob: async () => blob });

let fetched: string[] = [];
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  markSplashShown();
  window.history.replaceState(null, '', '/?screen=me');
  fetched = [];
  camera.checkPermissions.mockResolvedValue({ camera: 'prompt', photos: 'granted' });
  camera.takePhoto.mockResolvedValue({ webPath: 'file:///cache/shot.jpg', type: 0, saved: false });
  camera.chooseFromGallery.mockResolvedValue({
    results: [{ webPath: 'file:///cache/picked.jpg', type: 0, saved: false }],
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      fetched.push(url);
      return reply(new Blob([JPEG], { type: 'image/jpeg' }));
    }),
  );
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({ width: 1200, height: 900, close: () => undefined })),
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () =>
      ({
        fillStyle: '',
        fillRect: () => undefined,
        drawImage: () => undefined,
      }) as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback, type) => {
    callback(new Blob([new Uint8Array(48_000)], { type: type ?? 'image/png' }));
  });
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function openSheet(options: Parameters<typeof testServices>[0] = {}) {
  const t = testServices({ signedInAs: DEMO_MEMBER, ...options });
  render(<App services={t.services} />);
  fireEvent.click(await screen.findByRole('button', { name: /profile photo/ }));
  const sheet = await screen.findByRole('dialog', { name: 'Profile photo' });
  return { ...t, sheet };
}

async function cropAndUse() {
  const crop = await screen.findByRole('dialog', { name: 'Crop your photo' });
  fireEvent.click(within(crop).getByRole('button', { name: 'Use photo' }));
  return crop;
}

describe('photo capture on the phone (task 1.14)', () => {
  it('Take a photo opens the camera, then the same crop and upload', async () => {
    const clicks = vi.spyOn(HTMLInputElement.prototype, 'click');
    const { sheet, avatar } = await openSheet({ photoRules: true });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Take a photo' }));
    await cropAndUse();
    await waitFor(() => expect(avatar.uploads).toHaveLength(1));
    expect(camera.takePhoto).toHaveBeenCalledWith({
      quality: 90,
      correctOrientation: true,
      editable: 'no',
    });
    expect(camera.chooseFromGallery).not.toHaveBeenCalled();
    expect(fetched).toEqual(['file:///cache/shot.jpg']);
    expect(clicks).not.toHaveBeenCalled(); // no file input on the phone
  });

  it('Choose from gallery opens the photo picker for one photo, then the same upload', async () => {
    const { sheet, avatar } = await openSheet({ photoRules: true });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Choose from gallery' }));
    await cropAndUse();
    await waitFor(() => expect(avatar.uploads).toHaveLength(1));
    expect(camera.chooseFromGallery).toHaveBeenCalledWith(
      expect.objectContaining({ allowMultipleSelection: false, limit: 1 }),
    );
    expect(camera.takePhoto).not.toHaveBeenCalled();
  });

  it('after I agree, the camera opens straight away', async () => {
    const { sheet, avatar } = await openSheet();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Take a photo' }));
    const rules = await screen.findByRole('dialog', { name: 'Profile picture rules' });
    fireEvent.click(within(rules).getByRole('button', { name: 'I agree' }));
    await waitFor(() => expect(camera.takePhoto).toHaveBeenCalledTimes(1));
    await cropAndUse();
    await waitFor(() => expect(avatar.uploads).toHaveLength(1));
    expect(avatar.rules).toBe(true);
  });

  it('camera access off: the settings message with E7, and only the code is logged', async () => {
    camera.checkPermissions.mockResolvedValue({ camera: 'denied', photos: 'granted' });
    const { sheet } = await openSheet({ photoRules: true });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Take a photo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Camera access is off. You can turn it on in your phone settings, or choose a photo instead (E7).',
    );
    expect(camera.takePhoto).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith('photo', 'E7');
  });

  it('a denial reported by the plugin also gives E7', async () => {
    camera.takePhoto.mockRejectedValue(new Error('Camera permission denied'));
    const { sheet } = await openSheet({ photoRules: true });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Take a photo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('(E7)');
  });

  it('cancelling the camera or the picker is silent', async () => {
    camera.takePhoto.mockRejectedValue(new Error('No picture taken'));
    camera.chooseFromGallery.mockRejectedValue(new Error('Choose multimedia cancelled'));
    const { sheet, avatar } = await openSheet({ photoRules: true });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Take a photo' }));
    await waitFor(() => expect(camera.takePhoto).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole('button', { name: /profile photo/ }));
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Profile photo' })).getByRole('button', {
        name: 'Choose from gallery',
      }),
    );
    await waitFor(() => expect(camera.chooseFromGallery).toHaveBeenCalled());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('dialog', { name: 'Crop your photo' })).toBeNull();
    expect(avatar.uploads).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('a camera that fails shows E8', async () => {
    camera.takePhoto.mockRejectedValue(new Error('Something went wrong'));
    const { sheet } = await openSheet({ photoRules: true });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Take a photo' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      `${PHOTO_CODE_TEXT.E8.replace(/\.$/, '')} (E8).`,
    );
  });

  it('a photo that will not open shows E2', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reply(new Blob(['GIF89a'], { type: 'image/gif' }))),
    );
    const { sheet } = await openSheet({ photoRules: true });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Choose from gallery' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/JPEG, PNG or WebP.*\(E2\)/);
  });

  it('a refused upload shows E3 and keeps the old photo', async () => {
    const { sheet, avatar } = await openSheet({ photoRules: true, avatar: 'active' });
    avatar.failNextUpload();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Take a photo' }));
    const crop = await cropAndUse();
    expect(await within(crop).findByRole('alert')).toHaveTextContent(
      'Could not upload your photo. Your old photo is unchanged (E3).',
    );
    expect(avatar.state.status).toBe('active');
  });
});
