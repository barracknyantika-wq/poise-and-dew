import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { LoungeProblem, type LoungeAccess, type LoungeApi } from './api';

const LoungeContext = createContext<LoungeApi | null>(null);

export function LoungeProvider({ api, children }: { api: LoungeApi; children: ReactNode }) {
  return <LoungeContext.Provider value={api}>{children}</LoungeContext.Provider>;
}

/** The Lounge API, for screens inside the Lounge (feeds, authors, reports). */
// eslint-disable-next-line react-refresh/only-export-components
export function useLoungeApi(): LoungeApi {
  const api = useContext(LoungeContext);
  if (!api) throw new Error('useLoungeApi must be used within a LoungeProvider');
  return api;
}

export type AccessState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; access: LoungeAccess };

/** Loads her gates when the Lounge opens; `reload` after she joins or gives consent. */
// eslint-disable-next-line react-refresh/only-export-components
export function useLoungeAccess() {
  const api = useContext(LoungeContext);
  if (!api) throw new Error('useLoungeAccess must be used within a LoungeProvider');
  const [state, setState] = useState<AccessState>({ status: 'loading' });

  const settle = useCallback(
    (promise: Promise<LoungeAccess>) =>
      promise.then(
        (access): AccessState => ({ status: 'ready', access }),
        (error: unknown): AccessState => ({
          status: 'error',
          message:
            error instanceof LoungeProblem ? error.message : new LoungeProblem('unknown').message,
        }),
      ),
    [],
  );

  const reload = useCallback(async () => {
    setState(await settle(api.loadAccess()));
  }, [api, settle]);

  useEffect(() => {
    let active = true;
    void settle(api.loadAccess()).then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, [api, settle]);

  return { state, reload, api };
}
