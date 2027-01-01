import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '../auth/AuthProvider';
import type { KeyValueStore } from '../auth/storage';
import type { AvatarApi, AvatarState } from './api';

interface AvatarContextValue {
  api: AvatarApi;
  /** Null while loading or signed out. */
  state: AvatarState | null;
  /** A signed URL for her active photo; null while loading, on error, or without a photo. */
  photoUrl: string | null;
  setState(next: AvatarState): void;
  /**
   * A member with a task 1.11 photo is shown the new rules card once. True once she has seen it
   * (agreed or not); null while loading.
   */
  askedPublic: boolean | null;
  markAskedPublic(): void;
}

const AvatarContext = createContext<AvatarContextValue | null>(null);

const askedPublicKey = (memberId: string) => `pnd.photoPublicAsked.${memberId}`;

/**
 * Her own profile photo (task 1.11). The Lounge shows other members' photos through LoungeAvatar
 * and lounge_authors, never through this provider.
 */

export function AvatarProvider({
  api,
  store,
  children,
}: {
  api: AvatarApi;
  /** Remembers that the new rules card was shown. Without it, it is remembered until reload. */
  store?: KeyValueStore;
  children: ReactNode;
}) {
  const { user } = useAuth();
  const memberId = user?.id ?? null;
  const [loaded, setLoaded] = useState<{ member: string; state: AvatarState } | null>(null);
  const [url, setUrl] = useState<{ key: string; url: string } | null>(null);
  const [asked, setAsked] = useState<{ member: string; asked: boolean } | null>(null);

  useEffect(() => {
    if (!memberId) return;
    let active = true;
    if (!store) return;
    store.getItem(askedPublicKey(memberId)).then(
      (value) => active && setAsked({ member: memberId, asked: value === 'yes' }),
      () => active && setAsked({ member: memberId, asked: false }),
    );
    return () => {
      active = false;
    };
  }, [store, memberId]);

  const markAskedPublic = useCallback(() => {
    if (!memberId) return;
    setAsked({ member: memberId, asked: true });
    void store?.setItem(askedPublicKey(memberId), 'yes').catch(() => undefined);
  }, [store, memberId]);

  useEffect(() => {
    if (!memberId) return;
    let active = true;
    api.load().then(
      (state) => active && setLoaded({ member: memberId, state }),
      () => undefined, // Offline: the monogram stays.
    );
    return () => {
      active = false;
    };
  }, [api, memberId]);

  const state = loaded && loaded.member === memberId ? loaded.state : null;
  // She still sees her own photo while it is hidden for review.
  const path = state?.status === 'active' || state?.status === 'hidden' ? state.path : null;
  const key = path ? `${path}|${state?.updatedAt ?? ''}` : null;

  useEffect(() => {
    if (!path || !key) return;
    let active = true;
    api.signedUrl(path, state?.updatedAt ?? null).then(
      (signed) => active && setUrl({ key, url: signed }),
      () => active && setUrl(null),
    );
    return () => {
      active = false;
    };
  }, [api, path, key, state?.updatedAt]);

  const setState = useCallback(
    (next: AvatarState) => {
      if (memberId) setLoaded({ member: memberId, state: next });
    },
    [memberId],
  );

  const value = useMemo<AvatarContextValue>(
    () => ({
      api,
      state,
      photoUrl: key && url?.key === key ? url.url : null,
      setState,
      // Without a store it is remembered only in memory, starting as not asked.
      askedPublic: asked && asked.member === memberId ? asked.asked : store ? null : false,
      markAskedPublic,
    }),
    [api, state, key, url, setState, asked, memberId, markAskedPublic, store],
  );
  return <AvatarContext.Provider value={value}>{children}</AvatarContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAvatar(): AvatarContextValue {
  const value = useContext(AvatarContext);
  if (!value) throw new Error('useAvatar must be used within an AvatarProvider');
  return value;
}

/** Her photo URL, or null for the monogram (loading, error, removed or none). */
// eslint-disable-next-line react-refresh/only-export-components
export function useAvatarPhoto(): string | null {
  return useAvatar().photoUrl;
}
