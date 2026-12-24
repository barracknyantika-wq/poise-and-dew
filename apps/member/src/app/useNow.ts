import { useEffect, useState } from 'react';
import { fixedNow } from './devParams';

/** Current time, refreshed every 30 s (or frozen by ?now= in dev/capture builds). */
export function useNow(): Date {
  const [frozen] = useState(fixedNow);
  const [now, setNow] = useState(() => frozen ?? new Date());
  useEffect(() => {
    if (frozen) return;
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, [frozen]);
  return now;
}
