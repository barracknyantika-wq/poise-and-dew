import { analytics } from '@poise/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AuthProblem, problem, type AuthApi, type AuthUser, type CodeKind } from './api';
import type { KeyValueStore } from './storage';

export type AuthStatus = 'loading' | 'signed_out' | 'signed_in';

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  /** A calm message to show on the sign in screen (for example after a session ends). */
  notice: string | null;
  offline: boolean;
  /** Whether she finished the welcome survey: null while unknown. Offline with nothing cached counts as done. */
  surveyCompleted: boolean | null;
  /** She has seen the Welcome screen (null while loading). */
  welcomed: boolean | null;
  /** She has passed the Add your photo step (added a photo or skipped, task 1.12). */
  photoStepSeen: boolean | null;
  /** Her analytics choice: null = never chose, 'unknown' = could not load (offline). */
  analyticsChoice: boolean | null | 'unknown';
  /** True between a recovery code and a new password. */
  recovering: boolean;
  /** True once the app knows enough to show the right first screen. */
  ready: boolean;
  googleSignIn: 'enabled' | 'pending';
  signIn(email: string, password: string): Promise<void>;
  signUp(name: string, email: string, password: string): Promise<{ needsCode: boolean }>;
  verifyCode(email: string, code: string, kind: CodeKind): Promise<void>;
  resendCode(email: string, kind: CodeKind): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  finishPasswordReset(password: string): Promise<void>;
  signInWithGoogle(): Promise<void>;
  chooseAnalytics(granted: boolean): Promise<void>;
  /** Records that she finished the welcome survey (after the answers are saved). */
  markSurveyCompleted(): Promise<void>;
  /** After Let's begin on the Welcome screen. */
  markWelcomed(): Promise<void>;
  markPhotoStepSeen(): Promise<void>;
  signOut(): Promise<void>;
  /** Fresh sign-in before deleting: her password, or a code emailed to her. */
  confirmWithPassword(password: string): Promise<void>;
  sendConfirmCode(): Promise<void>;
  confirmWithCode(code: string): Promise<void>;
  /** Deletes her account, clears this device and signs her out with a notice. */
  deleteAccount(): Promise<void>;
  clearNotice(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const surveyKey = (id: string) => `pnd.survey_completed.${id}`;
const welcomeKey = (id: string) => `pnd.welcomed.${id}`;
const photoStepKey = (id: string) => `pnd.photoStep.${id}`;
export const SESSION_ENDED_NOTICE = 'For your security, please sign in again.';
const accountDeletedNotice = (reference: string) =>
  `Your account has been deleted. Reference ${reference.slice(0, 8).toUpperCase()}.`;

function isOnline() {
  return typeof navigator === 'undefined' ? true : navigator.onLine;
}

export function AuthProvider({
  api,
  store,
  googleSignIn = 'pending',
  children,
}: {
  api: AuthApi;
  store: KeyValueStore;
  googleSignIn?: 'enabled' | 'pending';
  children: ReactNode;
}) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [offline, setOffline] = useState(() => !isOnline());
  const [surveyCompleted, setSurveyCompleted] = useState<boolean | null>(null);
  const [welcomed, setWelcomed] = useState<boolean | null>(null);
  const [photoStepSeen, setPhotoStepSeen] = useState<boolean | null>(null);
  const [analyticsChoice, setAnalyticsChoice] = useState<boolean | null | 'unknown'>('unknown');
  const [recovering, setRecovering] = useState(false);
  const signingOut = useRef(false);
  const recoveringRef = useRef(false);

  // Load the facts that decide her first screen. Cached so a returning member opens offline.
  const loadFacts = useCallback(
    async (signedIn: AuthUser) => {
      const cached = await store.getItem(surveyKey(signedIn.id));
      const cachedWelcome = await store.getItem(welcomeKey(signedIn.id));
      if (cached !== null) setSurveyCompleted(cached === '1');
      const cachedPhotoStep = await store.getItem(photoStepKey(signedIn.id));
      if (cachedWelcome !== null) setWelcomed(cachedWelcome === '1');
      if (cachedPhotoStep !== null) setPhotoStepSeen(cachedPhotoStep === '1');
      try {
        const facts = await api.loadOnboarding(signedIn.id);
        setWelcomed(facts.welcomed);
        setPhotoStepSeen(facts.photoStepSeen);
        setSurveyCompleted(facts.surveyCompleted);
        await store.setItem(surveyKey(signedIn.id), facts.surveyCompleted ? '1' : '0');
        await store.setItem(welcomeKey(signedIn.id), facts.welcomed ? '1' : '0');
        await store.setItem(photoStepKey(signedIn.id), facts.photoStepSeen ? '1' : '0');
      } catch {
        // Offline (or a hiccup): keep the cached answers; with nothing cached, open Today.
        if (cached === null) setSurveyCompleted(true);
        if (cachedWelcome === null) setWelcomed(true);
        if (cachedPhotoStep === null) setPhotoStepSeen(true);
      }
      try {
        const choice = await api.loadAnalyticsConsent();
        setAnalyticsChoice(choice);
        analytics.setConsent(choice === true);
      } catch {
        setAnalyticsChoice('unknown');
        analytics.setConsent(false);
      }
    },
    [api, store],
  );

  const enter = useCallback(
    (signedIn: AuthUser) => {
      setUser(signedIn);
      setStatus('signed_in');
      setNotice(null);
      void loadFacts(signedIn);
    },
    [loadFacts],
  );

  const leave = useCallback((message: string | null) => {
    setUser(null);
    setStatus('signed_out');
    setSurveyCompleted(null);
    setWelcomed(null);
    setPhotoStepSeen(null);
    setAnalyticsChoice('unknown');
    setRecovering(false);
    recoveringRef.current = false;
    analytics.setConsent(false);
    setNotice(message);
  }, []);

  useEffect(() => {
    let active = true;
    // The stored session opens the app without the network.
    void api.getUser().then((stored) => {
      if (!active) return;
      if (stored) enter(stored);
      else leave(null);
    });
    const stop = api.onChange((event, changed) => {
      if (event === 'password_recovery') {
        recoveringRef.current = true;
        setRecovering(true);
      }
      if (event === 'signed_in' && changed) enter(changed);
      if (event === 'signed_out') {
        // Not started by her: the server ended the session (revoked or expired refresh).
        leave(signingOut.current ? null : SESSION_ENDED_NOTICE);
        signingOut.current = false;
      }
    });
    const goOnline = () => setOffline(false);
    const goOffline = () => setOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      active = false;
      stop();
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [api, enter, leave]);

  const guard = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (error) {
      throw error instanceof AuthProblem ? error : problem('unknown');
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      notice,
      offline,
      surveyCompleted,
      welcomed,
      photoStepSeen,
      analyticsChoice,
      recovering,
      ready:
        status === 'signed_out' ||
        (status === 'signed_in' &&
          surveyCompleted !== null &&
          welcomed !== null &&
          photoStepSeen !== null),
      googleSignIn,
      signIn: (email, password) => guard(() => api.signIn(email.trim(), password)),
      signUp: (name, email, password) =>
        guard(() => api.signUp(name.trim(), email.trim(), password)),
      verifyCode: (email, code, kind) =>
        guard(async () => {
          if (kind === 'recovery') {
            recoveringRef.current = true;
            setRecovering(true);
          }
          try {
            await api.verifyCode(email.trim(), code, kind);
          } catch (error) {
            if (kind === 'recovery') {
              recoveringRef.current = false;
              setRecovering(false);
            }
            throw error;
          }
        }),
      resendCode: (email, kind) => guard(() => api.resendCode(email.trim(), kind)),
      requestPasswordReset: (email) => guard(() => api.requestPasswordReset(email.trim())),
      finishPasswordReset: (password) =>
        guard(async () => {
          await api.setNewPassword(password);
          recoveringRef.current = false;
          setRecovering(false);
        }),
      signInWithGoogle: () =>
        guard(async () => {
          if (googleSignIn !== 'enabled') return;
          await api.signInWithGoogle();
        }),
      chooseAnalytics: (granted) =>
        guard(async () => {
          await api.saveAnalyticsConsent(granted);
          setAnalyticsChoice(granted);
          analytics.setConsent(granted);
        }),
      markWelcomed: async () => {
        // She moves on at once; saving is best effort (offline keeps the local copy).
        setWelcomed(true);
        if (!user) return;
        await store.setItem(welcomeKey(user.id), '1');
        await api.markWelcomed(user.id).catch(() => undefined);
      },
      markPhotoStepSeen: async () => {
        // Added or skipped: either way the step is done and never shown again.
        setPhotoStepSeen(true);
        if (!user) return;
        await store.setItem(photoStepKey(user.id), '1');
        await api.markPhotoStepSeen(user.id).catch(() => undefined);
      },
      markSurveyCompleted: async () => {
        setSurveyCompleted(true);
        if (user) await store.setItem(surveyKey(user.id), '1');
      },
      signOut: async () => {
        signingOut.current = true;
        await api.signOut();
        leave(null);
      },
      confirmWithPassword: (password) =>
        guard(async () => {
          if (!user?.email) throw problem('stale_sign_in');
          await api.confirmWithPassword(user.email, password);
        }),
      sendConfirmCode: () =>
        guard(async () => {
          if (!user?.email) throw problem('stale_sign_in');
          await api.sendConfirmCode(user.email);
        }),
      confirmWithCode: (code) =>
        guard(async () => {
          if (!user?.email) throw problem('stale_sign_in');
          await api.confirmWithCode(user.email, code);
        }),
      deleteAccount: () =>
        guard(async () => {
          const deletedId = user?.id;
          const reference = await api.deleteAccount();
          signingOut.current = true;
          await api.signOut();
          if (deletedId) {
            await store.removeItem(surveyKey(deletedId));
            await store.removeItem(`pnd.survey.${deletedId}`);
          }
          leave(accountDeletedNotice(reference));
        }),
      clearNotice: () => setNotice(null),
    }),
    [
      status,
      user,
      notice,
      offline,
      surveyCompleted,
      welcomed,
      photoStepSeen,
      analyticsChoice,
      recovering,
      googleSignIn,
      api,
      store,
      guard,
      leave,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
