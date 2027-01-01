import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { PHOTO_MESSAGES, type PoiseClient } from '@poise/shared';

/** hidden: three members reported it; only she and staff see it until staff review it. */
export type AvatarStatus = 'none' | 'active' | 'removed' | 'hidden';

export interface AvatarState {
  path: string | null;
  status: AvatarStatus;
  /** Also the cache key for the signed URL: a new photo gets a new URL. */
  updatedAt: string | null;
  /** When she set her photo in the last 24 hours (for the 5 a day limit). */
  recentChanges: string[];
  /** Her choice to show the photo to other Lounge members (task 1.12). */
  showInLounge: boolean;
}

export const NO_AVATAR: AvatarState = {
  path: null,
  status: 'none',
  updatedAt: null,
  recentChanges: [],
  showInLounge: true,
};

/** v2 (task 1.12): the rules say other Lounge members can see the photo. */
export const PHOTO_RULES_VERSION = 'photo-rules-v2';
export const AVATAR_BUCKET = 'avatars';
/** Signed URLs last an hour; we reuse one for 55 minutes. */
export const SIGNED_URL_SECONDS = 60 * 60;
const SIGNED_URL_REUSE_MS = 55 * 60 * 1000;

export type AvatarProblemCode = 'offline' | 'quota' | 'too_large' | 'unknown';

const MESSAGES: Record<AvatarProblemCode, string> = {
  offline: 'You seem to be offline. Please connect and try again.',
  quota: PHOTO_MESSAGES.quota,
  too_large: 'That photo is still too large after cropping. Please choose another one.',
  unknown: 'We could not save your photo. Your old photo is unchanged. Please try again.',
};

export class AvatarProblem extends Error {
  readonly code: AvatarProblemCode;
  constructor(code: AvatarProblemCode) {
    super(MESSAGES[code]);
    this.name = 'AvatarProblem';
    this.code = code;
  }
}

export function toAvatarProblem(error: unknown): AvatarProblem {
  if (error instanceof AvatarProblem) return error;
  if (
    isAuthRetryableFetchError(error) ||
    (error instanceof TypeError && /fetch|network/i.test(error.message))
  ) {
    return new AvatarProblem('offline');
  }
  const code = (error as { code?: string } | null)?.code;
  const message = (error as { message?: string } | null)?.message ?? '';
  if (code === 'PD007' || /5 times today|row-level security/i.test(message)) {
    return new AvatarProblem('quota');
  }
  return new AvatarProblem('unknown');
}

export interface AvatarApi {
  load(): Promise<AvatarState>;
  /** A signed URL for her own photo (1 hour), reused while it is fresh. */
  signedUrl(path: string, version: string | null): Promise<string>;
  /** True when she has agreed to the current rules: the picture rules and that Lounge members see it. */
  rulesAccepted(): Promise<boolean>;
  /** Saves both consents: profile_photo_rules and profile_photo_public. */
  acceptRules(): Promise<void>;
  /** Show or hide her photo in the Lounge. */
  setShowInLounge(show: boolean): Promise<AvatarState>;
  /** Uploads the re-encoded 512 x 512 JPEG, then points her profile at it. */
  upload(jpeg: Blob): Promise<AvatarState>;
  /** Deletes the file and resets her profile columns. */
  remove(): Promise<AvatarState>;
}

/** The member's own avatar path: the only one the storage policies allow. */
export const avatarPath = (memberId: string) => `${memberId}/avatar.jpg`;

/** In-memory signed URL cache, keyed by path and version. */
export function createSignedUrlCache(now: () => number = Date.now) {
  const entries = new Map<string, { url: string; expires: number }>();
  return {
    get(key: string): string | null {
      const hit = entries.get(key);
      if (!hit || hit.expires <= now()) return null;
      return hit.url;
    },
    set(key: string, url: string) {
      entries.set(key, { url, expires: now() + SIGNED_URL_REUSE_MS });
    },
    clear() {
      entries.clear();
    },
  };
}

export function createSupabaseAvatarApi(client: PoiseClient): AvatarApi {
  const cache = createSignedUrlCache();

  async function memberId(): Promise<string> {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new AvatarProblem('unknown');
    return id;
  }

  async function read(id: string): Promise<AvatarState> {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [profile, changes] = await Promise.all([
      client
        .from('profiles')
        .select('avatar_path, avatar_status, avatar_updated_at, show_photo_in_lounge')
        .eq('id', id)
        .maybeSingle(),
      client
        .from('avatar_changes')
        .select('changed_at')
        .gt('changed_at', since)
        .order('changed_at', { ascending: false }),
    ]);
    if (profile.error) throw toAvatarProblem(profile.error);
    if (changes.error) throw toAvatarProblem(changes.error);
    const row = profile.data;
    return {
      path: row?.avatar_path ?? null,
      status: (row?.avatar_status as AvatarStatus | undefined) ?? 'none',
      updatedAt: row?.avatar_updated_at ?? null,
      recentChanges: (changes.data ?? []).map((c) => c.changed_at),
      showInLounge: row?.show_photo_in_lounge ?? true,
    };
  }

  return {
    async load() {
      try {
        return await read(await memberId());
      } catch (error) {
        throw toAvatarProblem(error);
      }
    },
    async signedUrl(path, version) {
      const key = `${path}|${version ?? ''}`;
      const cached = cache.get(key);
      if (cached) return cached;
      const { data, error } = await client.storage
        .from(AVATAR_BUCKET)
        .createSignedUrl(path, SIGNED_URL_SECONDS);
      if (error || !data?.signedUrl) throw toAvatarProblem(error);
      cache.set(key, data.signedUrl);
      return data.signedUrl;
    },
    async rulesAccepted() {
      const { data, error } = await client
        .from('consents')
        .select('kind, granted')
        .in('kind', ['profile_photo_rules', 'profile_photo_public'])
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(20);
      if (error) throw toAvatarProblem(error);
      // The newest row of each kind decides, as private.has_consent does on the server.
      const latest = (kind: string) => (data ?? []).find((row) => row.kind === kind)?.granted;
      return latest('profile_photo_rules') === true && latest('profile_photo_public') === true;
    },
    async acceptRules() {
      const { error } = await client.from('consents').insert([
        { kind: 'profile_photo_rules', granted: true, wording_version: PHOTO_RULES_VERSION },
        { kind: 'profile_photo_public', granted: true, wording_version: PHOTO_RULES_VERSION },
      ]);
      if (error) throw toAvatarProblem(error);
    },
    async setShowInLounge(show) {
      try {
        const id = await memberId();
        const saved = await client
          .from('profiles')
          .update({ show_photo_in_lounge: show })
          .eq('id', id);
        if (saved.error) throw toAvatarProblem(saved.error);
        return await read(id);
      } catch (error) {
        throw toAvatarProblem(error);
      }
    },
    async upload(jpeg) {
      try {
        const id = await memberId();
        const path = avatarPath(id);
        const stored = await client.storage
          .from(AVATAR_BUCKET)
          .upload(path, jpeg, { upsert: true, contentType: 'image/jpeg', cacheControl: '0' });
        if (stored.error) throw toAvatarProblem(stored.error);
        // Same path and the status change together: if this fails, her profile still points at
        // what it did before.
        const saved = await client
          .from('profiles')
          .update({ avatar_path: path, avatar_status: 'active' })
          .eq('id', id);
        if (saved.error) throw toAvatarProblem(saved.error);
        cache.clear();
        return await read(id);
      } catch (error) {
        throw toAvatarProblem(error);
      }
    },
    async remove() {
      try {
        const id = await memberId();
        const removed = await client.storage.from(AVATAR_BUCKET).remove([avatarPath(id)]);
        if (removed.error) throw toAvatarProblem(removed.error);
        const saved = await client
          .from('profiles')
          .update({ avatar_path: null, avatar_status: 'none' })
          .eq('id', id);
        if (saved.error) throw toAvatarProblem(saved.error);
        cache.clear();
        return await read(id);
      } catch (error) {
        throw toAvatarProblem(error);
      }
    },
  };
}
