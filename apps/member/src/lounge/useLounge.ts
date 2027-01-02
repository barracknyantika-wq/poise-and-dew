import { useCallback, useEffect, useState } from 'react';
import type { LoungeAuthor } from './api';
import { useLoungeApi } from './LoungeProvider';

/**
 * Nicknames and visible photo paths for the authors on screen, from lounge_authors. `refresh`
 * after a report or a block, so a hidden photo or member disappears at once.
 */
export function useAuthors(memberIds: string[]) {
  const api = useLoungeApi();
  const key = [...new Set(memberIds)].sort().join(',');
  const [authors, setAuthors] = useState<Map<string, LoungeAuthor>>(new Map());
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!key) return;
    let active = true;
    api.loadAuthors(key.split(',')).then(
      (rows) => active && setAuthors(new Map(rows.map((row) => [row.memberId, row]))),
      () => undefined, // Offline: nicknames stay as they were; initials show.
    );
    return () => {
      active = false;
    };
  }, [api, key, version]);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  return { authors, refresh };
}

/** A signed URL for a visible photo path; null while loading, without a path, or on error. */
export function useLoungePhotoUrl(path: string | null): string | null {
  const api = useLoungeApi();
  const [loaded, setLoaded] = useState<{ path: string; url: string | null } | null>(null);

  useEffect(() => {
    if (!path) return;
    let active = true;
    api.photoUrl(path).then(
      (url) => active && setLoaded({ path, url }),
      () => active && setLoaded({ path, url: null }),
    );
    return () => {
      active = false;
    };
  }, [api, path]);

  return path && loaded?.path === path ? loaded.url : null;
}

/** "5 min ago", "3 h ago", "2 d ago": short, calm, no dates to parse. */
export function timeAgo(iso: string, now: Date): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}
