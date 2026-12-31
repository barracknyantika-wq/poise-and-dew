import {
  EMPTY_ANSWERS,
  SurveyProblem,
  cleanHealth,
  type HealthAnswers,
  type SurveyAnswers,
  type SurveyApi,
} from './api';

export interface FakeSurveyApi extends SurveyApi {
  answers: SurveyAnswers;
  health: HealthAnswers | null;
  /** Every consent choice, in order (the consents table is append-only). */
  consents: boolean[];
  completed: boolean;
  setOffline(offline: boolean): void;
}

/** Amara's answers, as in the design screens (Today's sample suggestions come from these). */
export const DEMO_ANSWERS: SurveyAnswers = {
  ...EMPTY_ANSWERS,
  displayName: 'Amara',
  skinType: 'combination',
  hairType: '4c',
  hairPorosity: 'high',
  nailType: 'enhanced',
  goals: ['calendar', 'consistency'],
};

/** In-memory SurveyApi. Mirrors the server: health answers need a granted consent. */
export function createFakeSurveyApi(start: SurveyAnswers = EMPTY_ANSWERS): FakeSurveyApi {
  let offline = false;
  const online = () => {
    if (offline) throw new SurveyProblem('offline');
  };
  const granted = () => api.consents[api.consents.length - 1] === true;
  const api: FakeSurveyApi = {
    answers: { ...start, goals: [...start.goals] },
    health: null,
    consents: [],
    completed: false,
    setOffline(value) {
      offline = value;
    },
    async load() {
      online();
      const consent = api.consents.length ? api.consents[api.consents.length - 1]! : null;
      return {
        answers: { ...api.answers, goals: [...api.answers.goals] },
        health: consent && api.health ? { ...api.health } : null,
        healthConsent: consent,
      };
    },
    async saveHealthConsent(value) {
      online();
      api.consents.push(value);
      // The withdrawal trigger deletes her health answers straight away.
      if (!value) api.health = null;
    },
    async save(answers, health) {
      online();
      if (health && !granted()) throw new SurveyProblem('unknown'); // RLS would refuse it
      api.answers = { ...answers, goals: [...answers.goals] };
      if (health) api.health = cleanHealth(health);
      api.completed = true;
    },
  };
  return api;
}
