// Every failure in the photo flow shows a calm message with a short code (task 1.14), so a
// phone report ("it says E3") tells us which step failed. Only the code is logged, never a
// name, email, path or the photo.
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { PHOTO_MESSAGES } from '@poise/shared';

export type PhotoCode = 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6' | 'E7' | 'E8' | 'E9';

export const PHOTO_CODE_TEXT: Record<PhotoCode, string> = {
  /** The picture rules agreement was not saved. */
  E1: 'Could not save your agreement. Please try again.',
  /** The photo could not be read, or is the wrong type or size. */
  E2: PHOTO_MESSAGES.unreadable,
  /** Storage refused or failed the upload. */
  E3: 'Could not upload your photo. Your old photo is unchanged.',
  /** The file is saved but her profile could not be pointed at it, or removing failed. */
  E4: 'Could not update your profile photo. Please try again.',
  E5: 'You seem to be offline. Please connect and try again.',
  E6: PHOTO_MESSAGES.quota,
  E7: 'Camera access is off. You can turn it on in your phone settings, or choose a photo instead.',
  E8: 'Could not open the camera or your photos. Please try again.',
  E9: 'That photo is still too large after cropping. Please choose another one.',
};

/** "Could not upload your photo. Your old photo is unchanged (E3)." */
export const withCode = (text: string, code: PhotoCode) =>
  `${text.replace(/\.\s*$/, '')} (${code}).`;

export class PhotoFlowError extends Error {
  readonly code: PhotoCode;
  constructor(code: PhotoCode, text: string = PHOTO_CODE_TEXT[code]) {
    super(withCode(text, code));
    this.name = 'PhotoFlowError';
    this.code = code;
  }
}

const isOffline = (error: unknown) =>
  isAuthRetryableFetchError(error) ||
  (error instanceof TypeError && /fetch|network/i.test(error.message)) ||
  (error as { code?: string } | null)?.code === 'offline';

/**
 * The error for a failed step: offline and the daily limit win over the step's own code.
 * Only PD007 (or its wording) means the daily limit; a row level security refusal does not.
 */
export function toPhotoFlowError(error: unknown, step: PhotoCode): PhotoFlowError {
  if (error instanceof PhotoFlowError) return error;
  if (isOffline(error)) return new PhotoFlowError('E5');
  const code = (error as { code?: string } | null)?.code;
  const message = (error as { message?: string } | null)?.message ?? '';
  if (code === 'PD007' || code === 'quota' || /5 times today/i.test(message)) {
    return new PhotoFlowError('E6');
  }
  if (code === 'too_large') return new PhotoFlowError('E9');
  return new PhotoFlowError(step);
}

/** Logs the code only and returns the message to show. */
export function photoErrorMessage(error: unknown, step: PhotoCode): string {
  const problem = toPhotoFlowError(error, step);
  console.warn('photo', problem.code);
  return problem.message;
}
