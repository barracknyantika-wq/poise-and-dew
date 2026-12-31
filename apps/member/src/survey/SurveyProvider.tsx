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
import {
  EMPTY_ANSWERS,
  toSurveyProblem,
  type HealthAnswers,
  type SurveyAnswers,
  type SurveyApi,
  type SurveyLoad,
} from './api';

/** Her non-health answers on this device. Health answers are never stored locally. */
// eslint-disable-next-line react-refresh/only-export-components
export const surveyStoreKey = (memberId: string) => `pnd.survey.${memberId}`;

interface SurveyContextValue {
  /** Her latest answers (local copy, refreshed from the server); null until she answers. */
  answers: SurveyAnswers | null;
  api: SurveyApi;
  /** Loads everything for the survey screen, falling back to the local copy when offline. */
  load(): Promise<SurveyLoad>;
  /**
   * Keeps a local copy first (so Today reacts even offline), then saves to the server and marks
   * the survey done. Throws a SurveyProblem when the server save fails.
   */
  finish(answers: SurveyAnswers, health: HealthAnswers | null): Promise<void>;
  /** Updates the first name in the local copy (after Account and privacy saves it). */
  rename(displayName: string): Promise<void>;
}

const SurveyContext = createContext<SurveyContextValue | null>(null);

function parse(raw: string | null): SurveyAnswers | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<SurveyAnswers>;
    return { ...EMPTY_ANSWERS, ...value, goals: Array.isArray(value.goals) ? value.goals : [] };
  } catch {
    return null;
  }
}

const hasAny = (a: SurveyAnswers) =>
  a.goals.length > 0 ||
  [
    a.skinType,
    a.hairType,
    a.hairPorosity,
    a.scalpType,
    a.nailType,
    a.hairFrequency,
    a.nailFrequency,
  ].some(Boolean);

export function SurveyProvider({
  api,
  store,
  children,
}: {
  api: SurveyApi;
  store: KeyValueStore;
  children: ReactNode;
}) {
  const auth = useAuth();
  const memberId = auth.status === 'signed_in' ? (auth.user?.id ?? null) : null;
  const [state, setState] = useState<{ memberId: string | null; answers: SurveyAnswers | null }>({
    memberId: null,
    answers: null,
  });
  const markSurveyCompleted = auth.markSurveyCompleted;

  const keep = useCallback(
    async (id: string, answers: SurveyAnswers) => {
      setState({ memberId: id, answers });
      await store.setItem(surveyStoreKey(id), JSON.stringify(answers));
    },
    [store],
  );

  // Local copy first, then the server's answers when it can be reached.
  useEffect(() => {
    if (!memberId) return;
    let active = true;
    void (async () => {
      const local = parse(await store.getItem(surveyStoreKey(memberId)));
      if (active) setState({ memberId, answers: local });
      try {
        const remote = await api.load();
        if (active && hasAny(remote.answers)) await keep(memberId, remote.answers);
      } catch {
        // Offline: the local copy stands.
      }
    })();
    return () => {
      active = false;
    };
  }, [api, store, memberId, keep]);

  const answers = state.memberId === memberId ? state.answers : null;

  const value = useMemo<SurveyContextValue>(
    () => ({
      answers,
      api,
      load: async () => {
        try {
          const remote = await api.load();
          // Answers kept on this phone after an offline Finish win over an empty server row.
          if (!hasAny(remote.answers) && answers && hasAny(answers)) {
            return {
              ...remote,
              answers: {
                ...answers,
                displayName: remote.answers.displayName ?? answers.displayName,
              },
            };
          }
          return remote;
        } catch {
          return { answers: answers ?? EMPTY_ANSWERS, health: null, healthConsent: null };
        }
      },
      finish: async (next, health) => {
        if (memberId) await keep(memberId, next);
        try {
          await api.save(next, health);
        } catch (error) {
          throw toSurveyProblem(error);
        }
        await markSurveyCompleted();
      },
      rename: async (displayName) => {
        if (memberId) await keep(memberId, { ...(answers ?? EMPTY_ANSWERS), displayName });
      },
    }),
    [answers, api, memberId, keep, markSurveyCompleted],
  );

  return <SurveyContext.Provider value={value}>{children}</SurveyContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSurvey(): SurveyContextValue {
  const ctx = useContext(SurveyContext);
  if (!ctx) throw new Error('useSurvey must be used within a SurveyProvider');
  return ctx;
}
