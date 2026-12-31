import type { PoiseClient } from '@poise/shared';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { HEALTH_WORDING_VERSION, MAX_CONDITIONS, MAX_NOTE } from './content';

/** Her non-health survey answers (prototype option keys; the survey_answers columns). */
export interface SurveyAnswers {
  displayName: string | null;
  skinType: string | null;
  hairType: string | null;
  hairPorosity: string | null;
  scalpType: string | null;
  nailType: string | null;
  hairFrequency: string | null;
  nailFrequency: string | null;
  goals: string[];
}

/** Optional health answers: stored only with a granted health_answers consent. */
export interface HealthAnswers {
  conditions: string[];
  note: string;
}

export const EMPTY_ANSWERS: SurveyAnswers = {
  displayName: null,
  skinType: null,
  hairType: null,
  hairPorosity: null,
  scalpType: null,
  nailType: null,
  hairFrequency: null,
  nailFrequency: null,
  goals: [],
};

export interface SurveyLoad {
  answers: SurveyAnswers;
  /** Null when she never answered, or when consent is not granted. */
  health: HealthAnswers | null;
  /** Her latest health consent: null when she never chose. */
  healthConsent: boolean | null;
}

export type SurveyProblemCode = 'offline' | 'unknown';

const MESSAGES: Record<SurveyProblemCode, string> = {
  offline: 'You seem to be offline. Please connect and try again.',
  unknown: 'Something went wrong on our side. Please try again in a moment.',
};

export class SurveyProblem extends Error {
  readonly code: SurveyProblemCode;
  constructor(code: SurveyProblemCode) {
    super(MESSAGES[code]);
    this.name = 'SurveyProblem';
    this.code = code;
  }
}

export function toSurveyProblem(error: unknown): SurveyProblem {
  if (error instanceof SurveyProblem) return error;
  if (
    isAuthRetryableFetchError(error) ||
    (error instanceof TypeError && /fetch|network/i.test(error.message))
  ) {
    return new SurveyProblem('offline');
  }
  return new SurveyProblem('unknown');
}

export interface SurveyApi {
  load(): Promise<SurveyLoad>;
  /** Records her health consent choice (a new consents row; "Not now" is granted = false). */
  saveHealthConsent(granted: boolean): Promise<void>;
  /**
   * Saves her answers and marks the survey completed. `health` is written only when it is not
   * null (the caller passes null unless she agreed).
   */
  save(answers: SurveyAnswers, health: HealthAnswers | null): Promise<void>;
}

/** Trims health answers to what the table accepts. */
export function cleanHealth(health: HealthAnswers): HealthAnswers {
  return {
    conditions: [...new Set(health.conditions)].slice(0, MAX_CONDITIONS),
    note: health.note.trim().slice(0, MAX_NOTE),
  };
}

const text = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : null);

export function createSupabaseSurveyApi(client: PoiseClient): SurveyApi {
  async function run<R extends { error: unknown }>(fn: () => PromiseLike<R>): Promise<R> {
    let result: R;
    try {
      result = await fn();
    } catch (error) {
      throw toSurveyProblem(error);
    }
    if (result.error) throw toSurveyProblem(result.error);
    return result;
  }

  async function memberId(): Promise<string> {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new SurveyProblem('unknown');
    return id;
  }

  return {
    async load() {
      const id = await memberId();
      const [profile, survey, consent] = await Promise.all([
        run(() => client.from('profiles').select('display_name').eq('id', id).maybeSingle()),
        run(() => client.from('survey_answers').select('*').eq('member_id', id).maybeSingle()),
        run(() =>
          client
            .from('consents')
            .select('granted')
            .eq('kind', 'health_answers')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
        ),
      ]);
      const healthConsent = consent.data ? consent.data.granted : null;
      let health: HealthAnswers | null = null;
      if (healthConsent) {
        const { data } = await run(() =>
          client
            .from('health_answers')
            .select('conditions, note')
            .eq('member_id', id)
            .maybeSingle(),
        );
        if (data) health = { conditions: data.conditions ?? [], note: data.note ?? '' };
      }
      const row = survey.data;
      return {
        answers: {
          displayName: text(profile.data?.display_name),
          skinType: text(row?.skin_type),
          hairType: text(row?.hair_type),
          hairPorosity: text(row?.hair_porosity),
          scalpType: text(row?.scalp_type),
          nailType: text(row?.nail_type),
          hairFrequency: text(row?.hair_frequency),
          nailFrequency: text(row?.nail_frequency),
          goals: row?.goals ?? [],
        },
        health,
        healthConsent,
      };
    },
    async saveHealthConsent(granted) {
      await run(() =>
        client
          .from('consents')
          .insert({ kind: 'health_answers', granted, wording_version: HEALTH_WORDING_VERSION }),
      );
    },
    async save(answers, health) {
      const id = await memberId();
      await run(() =>
        client.from('survey_answers').upsert(
          {
            member_id: id,
            skin_type: answers.skinType,
            hair_type: answers.hairType,
            hair_porosity: answers.hairPorosity,
            scalp_type: answers.scalpType,
            nail_type: answers.nailType,
            hair_frequency: answers.hairFrequency,
            nail_frequency: answers.nailFrequency,
            goals: answers.goals.slice(0, 10),
          },
          { onConflict: 'member_id' },
        ),
      );
      if (health) {
        const clean = cleanHealth(health);
        await run(() =>
          client
            .from('health_answers')
            .upsert(
              { member_id: id, conditions: clean.conditions, note: clean.note || null },
              { onConflict: 'member_id' },
            ),
        );
      }
      const name = answers.displayName?.trim();
      await run(() =>
        client
          .from('profiles')
          .update({
            survey_completed_at: new Date().toISOString(),
            ...(name ? { display_name: name.slice(0, 100) } : {}),
          })
          .eq('id', id),
      );
    },
  };
}
