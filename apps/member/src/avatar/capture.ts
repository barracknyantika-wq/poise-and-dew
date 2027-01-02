// Where a profile photo comes from (task 1.14). On the phone: the Capacitor Camera plugin, so
// "Take a photo" really opens the camera and "Choose a photo" opens the Android photo picker
// (no storage permission). In the browser and in tests: the hidden file inputs.
//
// Camera 9 marks getPhoto and pickImages deprecated; takePhoto and chooseFromGallery are their
// replacements with the same options (quality 90, orientation corrected, no built in editing,
// one photo).
import { Camera, MediaTypeSelection } from '@capacitor/camera';
import { Capacitor } from '@capacitor/core';
import { PhotoFlowError } from './photoErrors';

export interface PhotoSource {
  /** True when the plugin is used; false means the caller opens its file inputs. */
  native: boolean;
  /** The camera. Resolves to null when she cancels. */
  take(): Promise<Blob | null>;
  /** The photo picker, one photo. Resolves to null when she cancels. */
  choose(): Promise<Blob | null>;
}

const CANCELLED = /cancel|no picture|not taken|no image|no media/i;
const DENIED = /permission|denied/i;

function failure(error: unknown, pick: 'camera' | 'gallery'): PhotoFlowError | null {
  const message = String((error as { message?: unknown } | null)?.message ?? error ?? '');
  if (CANCELLED.test(message)) return null;
  if (pick === 'camera' && DENIED.test(message)) return new PhotoFlowError('E7');
  return new PhotoFlowError('E8');
}

/** Reads a plugin file path into a Blob for the existing checks, crop and upload. */
async function readPath(webPath: string | undefined): Promise<Blob> {
  if (!webPath) throw new PhotoFlowError('E8');
  const response = await fetch(Capacitor.convertFileSrc(webPath));
  if (!response.ok) throw new PhotoFlowError('E8');
  return response.blob();
}

export function nativePhotoSource(): PhotoSource {
  return {
    native: true,
    async take() {
      try {
        const status = await Camera.checkPermissions().catch(() => null);
        if (status?.camera === 'denied') throw new PhotoFlowError('E7');
        const result = await Camera.takePhoto({
          quality: 90,
          correctOrientation: true,
          editable: 'no',
        });
        return await readPath(result.webPath);
      } catch (error) {
        if (error instanceof PhotoFlowError) throw error;
        const problem = failure(error, 'camera');
        if (!problem) return null;
        throw problem;
      }
    },
    async choose() {
      try {
        const { results } = await Camera.chooseFromGallery({
          mediaType: MediaTypeSelection.Photo,
          allowMultipleSelection: false,
          limit: 1,
          editable: 'no',
        });
        const first = results[0];
        if (!first) return null;
        return await readPath(first.webPath);
      } catch (error) {
        if (error instanceof PhotoFlowError) throw error;
        const problem = failure(error, 'gallery');
        if (!problem) return null;
        throw problem;
      }
    },
  };
}

/** The file inputs do the picking; this source only says so. */
export const WEB_PHOTO_SOURCE: PhotoSource = {
  native: false,
  take: async () => null,
  choose: async () => null,
};

export const defaultPhotoSource = (): PhotoSource =>
  Capacitor.isNativePlatform() ? nativePhotoSource() : WEB_PHOTO_SOURCE;
