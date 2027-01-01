import { canChangeAvatar } from '@poise/shared';
import { AvatarProblem, NO_AVATAR, type AvatarApi, type AvatarState } from './api';

/** A soft rose square with a monogram-free figure: stands in for her photo in tests and captures. */
export const FAKE_PHOTO_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F1DDD9"/><stop offset="1" stop-color="#C98F8F"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="40" r="17" fill="#7C3A4E" opacity=".55"/><path d="M18 100c4-22 17-33 32-33s28 11 32 33z" fill="#7C3A4E" opacity=".55"/></svg>',
  );

export type AvatarPreset = 'none' | 'active' | 'removed';

export interface FakeAvatarApi extends AvatarApi {
  state: AvatarState;
  uploads: Blob[];
  rules: boolean;
  setOffline(offline: boolean): void;
  /** The next upload fails after the file step (the profile is left as it was). */
  failNextUpload(): void;
  failSignedUrl(fail: boolean): void;
}

const MEMBER = 'a0000000-0000-4000-8000-000000000001';

export function createFakeAvatarApi({
  preset = 'none',
  rules = false,
  recentChanges = [],
  now = () => new Date(),
}: {
  preset?: AvatarPreset;
  rules?: boolean;
  recentChanges?: string[];
  now?: () => Date;
} = {}): FakeAvatarApi {
  let offline = false;
  let failUpload = false;
  let failUrl = false;
  const online = () => {
    if (offline) throw new AvatarProblem('offline');
  };
  const at = '2026-12-30T09:00:00+03:00';
  const api: FakeAvatarApi = {
    state:
      preset === 'active'
        ? { path: `${MEMBER}/avatar.jpg`, status: 'active', updatedAt: at, recentChanges }
        : preset === 'removed'
          ? { path: null, status: 'removed', updatedAt: at, recentChanges }
          : { ...NO_AVATAR, recentChanges },
    uploads: [],
    rules,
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
      if (failUrl) throw new AvatarProblem('unknown');
      return FAKE_PHOTO_URL;
    },
    async rulesAccepted() {
      online();
      return api.rules;
    },
    async acceptRules() {
      online();
      api.rules = true;
    },
    async upload(jpeg) {
      online();
      // The storage policy refuses writes without the rules consent, and over the daily limit.
      if (!api.rules) throw new AvatarProblem('unknown');
      if (!canChangeAvatar(api.state.recentChanges, now())) throw new AvatarProblem('quota');
      api.uploads.push(jpeg);
      if (failUpload) {
        failUpload = false;
        throw new AvatarProblem('unknown');
      }
      const stamp = now().toISOString();
      api.state = {
        path: `${MEMBER}/avatar.jpg`,
        status: 'active',
        updatedAt: stamp,
        recentChanges: [stamp, ...api.state.recentChanges],
      };
      return { ...api.state };
    },
    async remove() {
      online();
      api.state = {
        ...NO_AVATAR,
        recentChanges: api.state.recentChanges,
        updatedAt: now().toISOString(),
      };
      return { ...api.state };
    },
  };
  return api;
}
