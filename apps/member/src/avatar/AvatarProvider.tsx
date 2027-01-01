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
import type { AvatarApi, AvatarState } from './api';

interface AvatarContextValue {
  api: AvatarApi;
  /** Null while loading or signed out. */
  state: AvatarState | null;
  /** A signed URL for her active photo; null while loading, on error, or without a photo. */
  photoUrl: string | null;
  setState(next: AvatarState): void;
}

const AvatarContext = createContext<AvatarContextValue | null>(null);

/** Her own profile photo (task 1.11). Never used by the Lounge or any screen about other members. */
export function AvatarProvider({ api, children }: { api: AvatarApi; children: ReactNode }) {
  const { user } = useAuth();
  const memberId = user?.id ?? null;
  const [loaded, setLoaded] = useState<{ member: string; state: AvatarState } | null>(null);
  const [url, setUrl] = useState<{ key: string; url: string } | null>(null);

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
  const path = state?.status === 'active' ? state.path : null;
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
    }),
    [api, state, key, url, setState],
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
