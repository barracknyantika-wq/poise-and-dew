import { canChangeAvatar } from '@poise/shared';
import { NO_AVATAR, type AvatarApi, type AvatarState } from './api';
import { PhotoFlowError } from './photoErrors';

/** A soft rose square with a monogram-free figure: stands in for her photo in tests and captures. */
export const FAKE_PHOTO_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F1DDD9"/><stop offset="1" stop-color="#C98F8F"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="40" r="17" fill="#7C3A4E" opacity=".55"/><path d="M18 100c4-22 17-33 32-33s28 11 32 33z" fill="#7C3A4E" opacity=".55"/></svg>',
  );

export type AvatarPreset = 'none' | 'active' | 'removed' | 'hidden';

export interface FakeAvatarApi extends AvatarApi {
  state: AvatarState;
  uploads: Blob[];
  /** The picture rules consent (what the storage policy checks). */
  rules: boolean;
  /** The task 1.12 consent that Lounge members may see the photo. */
  publicConsent: boolean;
  setOffline(offline: boolean): void;
  /** The next upload fails after the file step (the profile is left as it was). */
  failNextUpload(): void;
  failSignedUrl(fail: boolean): void;
}

const MEMBER = 'a0000000-0000-4000-8000-000000000001';

export function createFakeAvatarApi({
  preset = 'none',
  rules = false,
  publicConsent = rules,
  showInLounge = true,
  recentChanges = [],
  now = () => new Date(),
}: {
  preset?: AvatarPreset;
  rules?: boolean;
  /** Defaults to rules. False with rules true: a member from task 1.11. */
  publicConsent?: boolean;
  showInLounge?: boolean;
  recentChanges?: string[];
  now?: () => Date;
} = {}): FakeAvatarApi {
  let offline = false;
  let failUpload = false;
  let failUrl = false;
  const online = () => {
    if (offline) throw new PhotoFlowError('E5');
  };
  const at = '2026-12-30T09:00:00+03:00';
  const api: FakeAvatarApi = {
    state:
      preset === 'active' || preset === 'hidden'
        ? {
            path: `${MEMBER}/avatar.jpg`,
            status: preset,
            updatedAt: at,
            recentChanges,
            showInLounge,
          }
        : preset === 'removed'
          ? { path: null, status: 'removed', updatedAt: at, recentChanges, showInLounge }
          : { ...NO_AVATAR, recentChanges, showInLounge },
    uploads: [],
    rules,
    publicConsent,
    setOffline(next) {
      offline = next;
    },
    failNextUpload() {
      failUpload = true;
    },
    failSignedUrl(fail) {
      failUrl = fail;
    },
    async load() {
      online();
      return { ...api.state };
    },
    async signedUrl() {
      online();
      if (failUrl) throw new PhotoFlowError('E4');
      return FAKE_PHOTO_URL;
    },
    async rulesAccepted() {
      online();
      return api.rules && api.publicConsent;
    },
    async acceptRules() {
      online();
      api.rules = true;
      api.publicConsent = true;
    },
    async setShowInLounge(show) {
      online();
      api.state = { ...api.state, showInLounge: show };
      return { ...api.state };
    },
    async upload(jpeg) {
      online();
      // The storage policy refuses writes without the rules consent, and over the daily limit.
      if (!api.rules) throw new PhotoFlowError('E3');
      if (!canChangeAvatar(api.state.recentChanges, now())) throw new PhotoFlowError('E6');
      api.uploads.push(jpeg);
      if (failUpload) {
        failUpload = false;
        throw new PhotoFlowError('E3');
      }
      const stamp = now().toISOString();
      api.state = {
        path: `${MEMBER}/avatar.jpg`,
        status: 'active',
        updatedAt: stamp,
        recentChanges: [stamp, ...api.state.recentChanges],
        showInLounge: api.state.showInLounge,
      };
      return { ...api.state };
    },
    async remove() {
      online();
      api.state = {
        ...NO_AVATAR,
        recentChanges: api.state.recentChanges,
        showInLounge: api.state.showInLounge,
        updatedAt: now().toISOString(),
      };
      return { ...api.state };
    },
  };
  return api;
}
