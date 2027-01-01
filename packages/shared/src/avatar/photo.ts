/**
 * Profile photo rules, shared and pure (task 1.11). The type comes only from the file's first
 * bytes, never from its name or the type the system reports. The app then decodes the image,
 * crops a square and re-encodes it as a 512 x 512 JPEG, so nothing from the original file
 * (EXIF, GPS, hidden payloads) is ever uploaded.
 */

export type PhotoType = 'jpeg' | 'png' | 'webp';

export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const PHOTO_MIN_SIDE = 200;
export const PHOTO_MAX_SIDE = 8000;
export const AVATAR_OUTPUT = 512;
export const AVATAR_QUALITY = 0.85;
export const AVATAR_MAX_UPLOAD = 2 * 1024 * 1024;
export const AVATAR_CHANGES_PER_DAY = 5;
/** What the file input offers. The bytes decide; this only filters the picker. */
export const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';

export const PHOTO_MESSAGES = {
  type: 'Please choose a JPEG, PNG or WebP photo.',
  tooLarge: 'That photo is too large. Choose one under 10 MB.',
  tooSmall: 'That photo is too small. Choose one at least 200 by 200 pixels.',
  tooBig: 'That photo is too big to use. Choose one under 8000 pixels on each side.',
  unreadable: 'We could not open that photo. Please choose another one.',
  quota: 'You have changed your photo 5 times today. Try again tomorrow.',
} as const;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ascii = (bytes: Uint8Array, start: number, text: string) =>
  [...text].every((ch, i) => bytes[start + i] === ch.charCodeAt(0));

/** JPEG (FF D8 FF), PNG (the 8 byte signature) or WebP (RIFF....WEBP); anything else is null. */
export function detectImageType(bytes: Uint8Array): PhotoType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }
  if (bytes.length >= 8 && PNG_SIGNATURE.every((b, i) => bytes[i] === b)) return 'png';
  if (bytes.length >= 12 && ascii(bytes, 0, 'RIFF') && ascii(bytes, 8, 'WEBP')) return 'webp';
  return null;
}

export type PhotoCheck = { ok: true; type: PhotoType } | { ok: false; message: string };

/** Checks the first bytes (at least 12 of them) and the file size. */
export function validatePhotoFile({
  bytes,
  size,
}: {
  bytes: Uint8Array;
  size: number;
}): PhotoCheck {
  const type = detectImageType(bytes);
  if (!type) return { ok: false, message: PHOTO_MESSAGES.type };
  if (size > PHOTO_MAX_BYTES) return { ok: false, message: PHOTO_MESSAGES.tooLarge };
  return { ok: true, type };
}

/** After decoding: at least 200 x 200 and at most 8000 on a side. */
export function validatePhotoDimensions(
  width: number,
  height: number,
): { ok: true } | { ok: false; message: string } {
  if (!(width > 0 && height > 0)) return { ok: false, message: PHOTO_MESSAGES.unreadable };
  if (width < PHOTO_MIN_SIDE || height < PHOTO_MIN_SIDE) {
    return { ok: false, message: PHOTO_MESSAGES.tooSmall };
  }
  if (width > PHOTO_MAX_SIDE || height > PHOTO_MAX_SIDE) {
    return { ok: false, message: PHOTO_MESSAGES.tooBig };
  }
  return { ok: true };
}

export interface CropInput {
  imageW: number;
  imageH: number;
  /** 1 = the shorter side fills the frame; up to 4. */
  zoom: number;
  /** How far she dragged the photo, in frame pixels (right and down are positive). */
  offsetX: number;
  offsetY: number;
  /** The on-screen square frame, in pixels. */
  viewport: number;
}

export interface SourceRect {
  sx: number;
  sy: number;
  size: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

/** How many frame pixels one image pixel takes at this zoom. */
export const cropScale = (imageW: number, imageH: number, zoom: number, viewport: number) =>
  (viewport / Math.min(imageW, imageH)) * clampZoom(zoom);

export const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/** The largest drag, in frame pixels, that still keeps the frame covered by the photo. */
export function maxOffset({
  imageW,
  imageH,
  zoom,
  viewport,
}: Omit<CropInput, 'offsetX' | 'offsetY'>) {
  const scale = cropScale(imageW, imageH, zoom, viewport);
  return {
    x: Math.max(0, (imageW * scale - viewport) / 2),
    y: Math.max(0, (imageH * scale - viewport) / 2),
  };
}

/**
 * The square of the original image under the frame, always inside the image. Drawn onto a
 * 512 x 512 canvas it gives the avatar.
 */
export function cropSourceRect(input: CropInput): SourceRect {
  const { imageW, imageH, viewport } = input;
  const scale = cropScale(imageW, imageH, input.zoom, viewport);
  const limit = maxOffset(input);
  const offsetX = Math.min(limit.x, Math.max(-limit.x, input.offsetX));
  const offsetY = Math.min(limit.y, Math.max(-limit.y, input.offsetY));
  const size = Math.min(imageW, imageH, viewport / scale);
  const cx = imageW / 2 - offsetX / scale;
  const cy = imageH / 2 - offsetY / scale;
  const sx = Math.min(imageW - size, Math.max(0, cx - size / 2));
  const sy = Math.min(imageH - size, Math.max(0, cy - size / 2));
  return { sx, sy, size };
}

/** Changes in the last 24 hours (times as ISO strings or Dates) leave room for one more. */
export function canChangeAvatar(changes: Array<string | Date>, now: Date): boolean {
  const since = now.getTime() - 24 * 60 * 60 * 1000;
  return changes.filter((c) => new Date(c).getTime() > since).length < AVATAR_CHANGES_PER_DAY;
}
