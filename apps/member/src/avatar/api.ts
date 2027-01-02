import type { PoiseClient } from '@poise/shared';
import { PhotoFlowError, toPhotoFlowError } from './photoErrors';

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

/** Postgres: a check constraint refused the row (the consent kind is not live yet). */
const CHECK_VIOLATION = '23514';
/** A selected column does not exist (Postgres, or PostgREST's schema cache). */
const MISSING_COLUMN = new Set(['42703', 'PGRST204']);
const errorCode = (error: unknown) => (error as { code?: string } | null)?.code;

export interface AvatarApi {
  load(): Promise<AvatarState>;
  /** A signed URL for her own photo (1 hour), reused while it is fresh. */
  signedUrl(path: string, version: string | null): Promise<string>;
  /** True when she has agreed to the current rules: the picture rules and that Lounge members see it. */
  rulesAccepted(): Promise<boolean>;
  /** Saves profile_photo_rules (what storage checks), then profile_photo_public when it exists. */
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
    if (!id) throw new PhotoFlowError('E3');
    return id;
  }

  // False once the server says show_photo_in_lounge (migration 0400) is not there yet.
  let loungeColumn = true;
  // False once the server refuses the profile_photo_public kind (migration 0400 not applied).
  let publicKind = true;

  async function readProfile(id: string) {
    if (loungeColumn) {
      const full = await client
        .from('profiles')
        .select('avatar_path, avatar_status, avatar_updated_at, show_photo_in_lounge')
        .eq('id', id)
        .maybeSingle();
      if (!full.error || !MISSING_COLUMN.has(errorCode(full.error) ?? '')) return full;
      loungeColumn = false;
    }
    const basic = await client
      .from('profiles')
      .select('avatar_path, avatar_status, avatar_updated_at')
      .eq('id', id)
      .maybeSingle();
    return { ...basic, data: basic.data ? { ...basic.data, show_photo_in_lounge: true } : null };
  }

  async function read(id: string): Promise<AvatarState> {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [profile, changes] = await Promise.all([
      readProfile(id),
      client
        .from('avatar_changes')
        .select('changed_at')
        .gt('changed_at', since)
        .order('changed_at', { ascending: false }),
    ]);
    if (profile.error) throw toPhotoFlowError(profile.error, 'E4');
    if (changes.error) throw toPhotoFlowError(changes.error, 'E4');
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
        throw toPhotoFlowError(error, 'E4');
      }
    },
    async signedUrl(path, version) {
      const key = `${path}|${version ?? ''}`;
      const cached = cache.get(key);
      if (cached) return cached;
      const { data, error } = await client.storage
        .from(AVATAR_BUCKET)
        .createSignedUrl(path, SIGNED_URL_SECONDS);
      if (error || !data?.signedUrl) throw toPhotoFlowError(error, 'E4');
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
      if (error) throw toPhotoFlowError(error, 'E1');
      // The newest row of each kind decides, as private.has_consent does on the server.
      const latest = (kind: string) => (data ?? []).find((row) => row.kind === kind)?.granted;
      if (latest('profile_photo_rules') !== true) return false;
      // Before migration 0400 there is no public consent to give; the rules alone are enough.
      return latest('profile_photo_public') === true || !publicKind;
    },
    async acceptRules() {
      // One row at a time: the rules consent is what the storage policy checks, so it must not
      // be lost because the newer kind is refused.
      const rules = await client.from('consents').insert({
        kind: 'profile_photo_rules',
        granted: true,
        wording_version: PHOTO_RULES_VERSION,
      });
      if (rules.error) throw toPhotoFlowError(rules.error, 'E1');
      if (!publicKind) return;
      const shown = await client.from('consents').insert({
        kind: 'profile_photo_public',
        granted: true,
        wording_version: PHOTO_RULES_VERSION,
      });
      if (!shown.error) return;
      if (errorCode(shown.error) === CHECK_VIOLATION) {
        publicKind = false;
        return;
      }
      throw toPhotoFlowError(shown.error, 'E1');
    },
    async setShowInLounge(show) {
      try {
        const id = await memberId();
        const saved = await client
          .from('profiles')
          .update({ show_photo_in_lounge: show })
          .eq('id', id);
        if (saved.error) throw toPhotoFlowError(saved.error, 'E4');
        return await read(id);
      } catch (error) {
        throw toPhotoFlowError(error, 'E4');
      }
    },
    async upload(jpeg) {
      try {
        const id = await memberId();
        const path = avatarPath(id);
        const stored = await client.storage
          .from(AVATAR_BUCKET)
          .upload(path, jpeg, { upsert: true, contentType: 'image/jpeg', cacheControl: '0' });
        if (stored.error) throw toPhotoFlowError(stored.error, 'E3');
        // Same path and the status change together: if this fails, her profile still points at
        // what it did before.
        const saved = await client
          .from('profiles')
          .update({ avatar_path: path, avatar_status: 'active' })
          .eq('id', id);
        if (saved.error) throw toPhotoFlowError(saved.error, 'E4');
        cache.clear();
        // The photo is saved. A failed read afterwards must not report a failure.
        try {
          return await read(id);
        } catch {
          const stamp = new Date().toISOString();
          return {
            path,
            status: 'active',
            updatedAt: stamp,
            recentChanges: [stamp],
            showInLounge: true,
          };
        }
      } catch (error) {
        throw toPhotoFlowError(error, 'E3');
      }
    },
    async remove() {
      try {
        const id = await memberId();
        const removed = await client.storage.from(AVATAR_BUCKET).remove([avatarPath(id)]);
        if (removed.error) throw toPhotoFlowError(removed.error, 'E4');
        const saved = await client
          .from('profiles')
          .update({ avatar_path: null, avatar_status: 'none' })
          .eq('id', id);
        if (saved.error) throw toPhotoFlowError(saved.error, 'E4');
        cache.clear();
        return await read(id);
      } catch (error) {
        throw toPhotoFlowError(error, 'E4');
      }
    },
  };
}
