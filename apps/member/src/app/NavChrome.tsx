import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface NavChromeValue {
  /** How many open sheets or flows want the bottom nav out of the way. */
  hideCount: number;
  /** Asks for the nav to hide; call the returned function to release. */
  hide(): () => void;
}

const NavChromeContext = createContext<NavChromeValue | null>(null);

/** Lets sheets and full screen flows hide the floating bottom nav while they are open. */
export function NavChromeProvider({ children }: { children: ReactNode }) {
  const [hideCount, setHideCount] = useState(0);
  const hide = useCallback(() => {
    setHideCount((n) => n + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      setHideCount((n) => Math.max(0, n - 1));
    };
  }, []);
  const value = useMemo(() => ({ hideCount, hide }), [hideCount, hide]);
  return <NavChromeContext.Provider value={value}>{children}</NavChromeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useNavHidden(): boolean {
  return (useContext(NavChromeContext)?.hideCount ?? 0) > 0;
}

/** Hides the bottom nav while `active` is true (no-op outside the app shell). */
// eslint-disable-next-line react-refresh/only-export-components
export function useHideNav(active: boolean) {
  const hide = useContext(NavChromeContext)?.hide;
  useEffect(() => {
    if (active && hide) return hide();
  }, [active, hide]);
}
