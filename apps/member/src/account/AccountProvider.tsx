import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AccountApi } from './api';

const AccountContext = createContext<AccountApi | null>(null);

export function AccountProvider({ api, children }: { api: AccountApi; children: ReactNode }) {
  return <AccountContext.Provider value={api}>{children}</AccountContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAccountApi(): AccountApi {
  const api = useContext(AccountContext);
  if (!api) throw new Error('useAccountApi must be used within an AccountProvider');
  return api;
}

export type Loadable<T> =
  { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error' };

/** Loads once on mount; errors leave the screen on its fallback. */
// eslint-disable-next-line react-refresh/only-export-components
export function useLoad<T>(load: (api: AccountApi) => Promise<T>): Loadable<T> {
  const api = useAccountApi();
  const [state, setState] = useState<Loadable<T>>({ status: 'loading' });
  useEffect(() => {
    let active = true;
    load(api).then(
      (value) => active && setState({ status: 'ready', value }),
      () => active && setState({ status: 'error' }),
    );
    return () => {
      active = false;
    };
    // `load` is a stable module-level function at every call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);
  return state;
}
