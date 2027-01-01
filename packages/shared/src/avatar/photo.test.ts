import { describe, expect, it } from 'vitest';
import {
  AVATAR_MAX_UPLOAD,
  canChangeAvatar,
  cropSourceRect,
  detectImageType,
  maxOffset,
  PHOTO_MESSAGES,
  validatePhotoDimensions,
  validatePhotoFile,
} from './photo';

const bytes = (...parts: Array<number[] | string>) =>
  new Uint8Array(
    parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)),
  );
const pad = (b: Uint8Array, n = 32) => {
  const out = new Uint8Array(Math.max(n, b.length));
  out.set(b);
  return out;
};

const JPEG = pad(bytes([0xff, 0xd8, 0xff, 0xe0], 'JFIF'));
const PNG = pad(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
const WEBP = pad(bytes('RIFF', [0x24, 0, 0, 0], 'WEBPVP8 '));

describe('detectImageType (magic bytes only)', () => {
  it.each([
    ['JPEG', JPEG, 'jpeg'],
    ['PNG', PNG, 'png'],
    ['WebP', WEBP, 'webp'],
  ])('accepts %s', (_, b, type) => {
    expect(detectImageType(b)).toBe(type);
  });

  it.each([
    ['GIF', pad(bytes('GIF89a'))],
    ['SVG', pad(bytes('<svg xmlns="http://www.w3.org/2000/svg">'))],
    ['SVG with an XML header', pad(bytes('<?xml version="1.0"?><svg>'))],
    ['HEIC', pad(bytes([0, 0, 0, 0x18], 'ftypheic'))],
    ['HEIF', pad(bytes([0, 0, 0, 0x18], 'ftypmif1'))],
    ['BMP', pad(bytes('BM'))],
    ['TIFF (little endian)', pad(bytes([0x49, 0x49, 0x2a, 0x00]))],
    ['TIFF (big endian)', pad(bytes([0x4d, 0x4d, 0x00, 0x2a]))],
    ['PDF', pad(bytes('%PDF-1.7'))],
    ['a Windows .exe renamed to photo.jpg', pad(bytes('MZ', [0x90, 0, 3, 0]))],
    ['a RIFF file that is not WebP (WAV)', pad(bytes('RIFF', [0x24, 0, 0, 0], 'WAVEfmt '))],
    ['a JPEG cut after two bytes', bytes([0xff, 0xd8])],
    ['an empty file', new Uint8Array()],
  ])('refuses %s', (_, b) => {
    expect(detectImageType(b)).toBeNull();
  });

  it('refuses a GIF polyglot that carries a PNG signature further in', () => {
    const polyglot = pad(
      bytes('GIF89a', [1, 0, 1, 0], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      64,
    );
    expect(detectImageType(polyglot)).toBeNull();
  });

  it('refuses HTML that hides a JPEG header later in the file', () => {
    expect(detectImageType(pad(bytes('<html>', [0xff, 0xd8, 0xff])))).toBeNull();
  });
});

describe('validatePhotoFile', () => {
  it('names the problem for the wrong type, whatever the size', () => {
    expect(validatePhotoFile({ bytes: pad(bytes('GIF89a')), size: 1000 })).toEqual({
      ok: false,
      message: 'Please choose a JPEG, PNG or WebP photo.',
    });
  });

  it('refuses files over 10 MB and accepts exactly 10 MB', () => {
    expect(validatePhotoFile({ bytes: JPEG, size: 10 * 1024 * 1024 + 1 })).toEqual({
      ok: false,
      message: 'That photo is too large. Choose one under 10 MB.',
    });
    expect(validatePhotoFile({ bytes: PNG, size: 10 * 1024 * 1024 })).toEqual({
      ok: true,
      type: 'png',
    });
  });
});

describe('validatePhotoDimensions', () => {
  it.each([
    [199, 800, PHOTO_MESSAGES.tooSmall],
    [800, 199, PHOTO_MESSAGES.tooSmall],
    [8001, 800, PHOTO_MESSAGES.tooBig],
    [800, 8001, PHOTO_MESSAGES.tooBig],
    [0, 0, PHOTO_MESSAGES.unreadable],
  ])('%i x %i is refused', (w, h, message) => {
    expect(validatePhotoDimensions(w, h)).toEqual({ ok: false, message });
  });

  it.each([
    [200, 200],
    [8000, 8000],
    [4032, 3024],
  ])('%i x %i is fine', (w, h) => {
    expect(validatePhotoDimensions(w, h)).toEqual({ ok: true });
  });
});

describe('cropSourceRect', () => {
  const base = { imageW: 4000, imageH: 3000, viewport: 300 };

  it('at zoom 1 and no drag takes the centred square of the shorter side', () => {
    expect(cropSourceRect({ ...base, zoom: 1, offsetX: 0, offsetY: 0 })).toEqual({
      sx: 500,
      sy: 0,
      size: 3000,
    });
  });

  it('zoom 2 halves the square, still centred', () => {
    expect(cropSourceRect({ ...base, zoom: 2, offsetX: 0, offsetY: 0 })).toEqual({
      sx: 1250,
      sy: 750,
      size: 1500,
    });
  });

  it('clamps a drag so the frame never leaves the photo', () => {
    const far = cropSourceRect({ ...base, zoom: 1, offsetX: 10_000, offsetY: -10_000 });
    expect(far).toEqual({ sx: 0, sy: 0, size: 3000 });
    const other = cropSourceRect({ ...base, zoom: 1, offsetX: -10_000, offsetY: 0 });
    expect(other.sx + other.size).toBe(4000);
  });

  it('keeps zoom between 1 and 4', () => {
    expect(cropSourceRect({ ...base, zoom: 0.2, offsetX: 0, offsetY: 0 }).size).toBe(3000);
    expect(cropSourceRect({ ...base, zoom: 40, offsetX: 0, offsetY: 0 }).size).toBe(750);
  });

  it('gives the drag room that matches the zoom', () => {
    expect(maxOffset({ ...base, zoom: 1 })).toEqual({ x: 50, y: 0 });
    expect(maxOffset({ ...base, zoom: 2 })).toEqual({ x: 250, y: 150 });
  });

  it('works for a portrait photo at the 200 px minimum', () => {
    expect(
      cropSourceRect({ imageW: 200, imageH: 300, viewport: 300, zoom: 1, offsetX: 0, offsetY: 0 }),
    ).toEqual({
      sx: 0,
      sy: 50,
      size: 200,
    });
  });
});

describe('canChangeAvatar (5 a day)', () => {
  const now = new Date('2027-01-01T12:00:00Z');
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

  it('allows a fifth change and refuses a sixth within 24 hours', () => {
    expect(canChangeAvatar([1, 2, 3, 4].map(hoursAgo), now)).toBe(true);
    expect(canChangeAvatar([1, 2, 3, 4, 5].map(hoursAgo), now)).toBe(false);
  });

  it('forgets changes older than 24 hours', () => {
    expect(canChangeAvatar([1, 2, 3, 4, 25].map(hoursAgo), now)).toBe(true);
  });

  it('the upload limit is 2 MB', () => {
    expect(AVATAR_MAX_UPLOAD).toBe(2_097_152);
  });
});
