import {
  AVATAR_MAX_UPLOAD,
  AVATAR_OUTPUT,
  AVATAR_QUALITY,
  PHOTO_MESSAGES,
  validatePhotoDimensions,
  validatePhotoFile,
  type SourceRect,
} from '@poise/shared';
import { AvatarProblem } from './api';

export interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  /** For showing it in the crop screen. */
  url: string | null;
  close(): void;
}

export interface CanvasLike {
  width: number;
  height: number;
  getContext(
    kind: '2d',
  ): Pick<CanvasRenderingContext2D, 'drawImage' | 'fillRect' | 'fillStyle'> | null;
  toBlob(callback: (blob: Blob | null) => void, type: string, quality: number): void;
}

export type MakeCanvas = () => CanvasLike;

const defaultCanvas: MakeCanvas = () => document.createElement('canvas') as unknown as CanvasLike;

async function headBytes(file: Blob, count = 16): Promise<Uint8Array> {
  const slice = file.slice(0, count);
  if (typeof slice.arrayBuffer === 'function') return new Uint8Array(await slice.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(slice);
  });
}

/** Decodes with the browser. A file it cannot decode is refused. */
export async function decodeImage(file: Blob): Promise<DecodedImage> {
  // The preview URL is best effort: only the decode itself decides whether the photo is usable.
  let url: string | null = null;
  try {
    url = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
  } catch {
    url = null;
  }
  const release = () => {
    if (url) URL.revokeObjectURL(url);
  };
  try {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        url,
        close: () => {
          bitmap.close();
          release();
        },
      };
    }
    if (!url) throw new Error('no decoder');
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, url, close: release };
  } catch {
    release();
    throw new Error(PHOTO_MESSAGES.unreadable);
  }
}

export type Prepared = { ok: true; image: DecodedImage } | { ok: false; message: string };

/**
 * Every check before the crop screen: the type from the first bytes, the 10 MB limit, that it
 * decodes, and its dimensions.
 */
export async function preparePhoto(
  file: Blob,
  decode: (file: Blob) => Promise<DecodedImage> = decodeImage,
): Promise<Prepared> {
  const check = validatePhotoFile({ bytes: await headBytes(file), size: file.size });
  if (!check.ok) return check;
  let image: DecodedImage;
  try {
    image = await decode(file);
  } catch {
    return { ok: false, message: PHOTO_MESSAGES.unreadable };
  }
  const size = validatePhotoDimensions(image.width, image.height);
  if (!size.ok) {
    image.close();
    return size;
  }
  return { ok: true, image };
}

/**
 * Draws the chosen square onto a fresh 512 x 512 canvas and encodes a JPEG at 0.85. Only pixels
 * are copied, so no metadata from the original (EXIF, GPS, anything appended) survives.
 */
export async function encodeAvatar(
  image: DecodedImage,
  rect: SourceRect,
  makeCanvas: MakeCanvas = defaultCanvas,
): Promise<Blob> {
  const canvas = makeCanvas();
  canvas.width = AVATAR_OUTPUT;
  canvas.height = AVATAR_OUTPUT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new AvatarProblem('unknown');
  // A white base: PNG and WebP transparency becomes white, not black, in the JPEG.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, AVATAR_OUTPUT, AVATAR_OUTPUT);
  ctx.drawImage(
    image.source,
    rect.sx,
    rect.sy,
    rect.size,
    rect.size,
    0,
    0,
    AVATAR_OUTPUT,
    AVATAR_OUTPUT,
  );
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', AVATAR_QUALITY),
  );
  if (!blob) throw new AvatarProblem('unknown');
  if (blob.size >= AVATAR_MAX_UPLOAD) throw new AvatarProblem('too_large');
  return blob;
}
