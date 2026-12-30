import type { PoiseClient } from '@poise/shared';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';

export type PlanKey = 'essential' | 'member' | 'pro';

/** Her Lounge and Care gates, from my_access() (the same helpers RLS uses). */
export interface LoungeAccess {
  plan: PlanKey;
  circlesFlag: boolean;
  careFlag: boolean;
  canUseCircles: boolean;
  canAddCare: boolean;
  rulesAccepted: boolean;
  careConsent: boolean;
  nickname: string | null;
}

export type LoungeProblemCode =
  | 'offline'
  | 'nickname_taken'
  | 'nickname_invalid'
  | 'nickname_real_name'
  | 'nickname_too_soon'
  | 'not_allowed'
  | 'unknown';

const MESSAGES: Record<LoungeProblemCode, string> = {
  offline: 'You seem to be offline. Please connect and try again.',
  nickname_taken: 'That nickname is taken. Try another, or shuffle for a new one.',
  nickname_invalid: 'Use 3 to 24 letters or numbers. A dot, dash or underscore is fine.',
  nickname_real_name: 'Please choose a nickname that is not your real name.',
  nickname_too_soon: 'You can change your nickname once every 30 days.',
  not_allowed: 'This needs a paid plan. Please check your membership.',
  unknown: 'Something went wrong on our side. Please try again in a moment.',
};

export class LoungeProblem extends Error {
  readonly code: LoungeProblemCode;
  constructor(code: LoungeProblemCode) {
    super(MESSAGES[code]);
    this.name = 'LoungeProblem';
    this.code = code;
  }
}

export const COMMUNITY_RULES_VERSION = 'community-rules-v1';
export const CARE_CONSENT_VERSION = 'care-v1';

/** Maps a PostgREST or network error to a calm LoungeProblem. */
export function toLoungeProblem(error: unknown): LoungeProblem {
  if (error instanceof LoungeProblem) return error;
  if (
    isAuthRetryableFetchError(error) ||
    (error instanceof TypeError && /fetch|network/i.test(error.message))
  ) {
    return new LoungeProblem('offline');
  }
  const code = (error as { code?: string } | null)?.code ?? '';
  if (code === '23505') return new LoungeProblem('nickname_taken');
  if (code === '23514') return new LoungeProblem('nickname_invalid');
  if (code === 'PD004') return new LoungeProblem('nickname_real_name');
  if (code === 'PD003') return new LoungeProblem('nickname_too_soon');
  if (code === '42501') return new LoungeProblem('not_allowed');
  return new LoungeProblem('unknown');
}

export interface LoungeApi {
  loadAccess(): Promise<LoungeAccess>;
  /** Saves her nickname and her acceptance of the community rules. */
  joinLounge(nickname: string): Promise<void>;
  grantCareConsent(): Promise<void>;
}

function asAccess(raw: Record<string, unknown>): LoungeAccess {
  const plan = raw.plan === 'member' || raw.plan === 'pro' ? raw.plan : 'essential';
  return {
    plan,
    circlesFlag: raw.circles_flag === true,
    careFlag: raw.care_flag === true,
    canUseCircles: raw.can_use_circles === true,
    canAddCare: raw.can_add_care === true,
    rulesAccepted: raw.rules_accepted === true,
    careConsent: raw.care_consent === true,
    nickname: typeof raw.nickname === 'string' ? raw.nickname : null,
  };
}

export function createSupabaseLoungeApi(client: PoiseClient): LoungeApi {
  async function run<R extends { error: unknown }>(fn: () => PromiseLike<R>): Promise<R> {
    let result: R;
    try {
      result = await fn();
    } catch (error) {
      throw toLoungeProblem(error);
    }
    if (result.error) throw toLoungeProblem(result.error);
    return result;
  }

  return {
    async loadAccess() {
      const { data } = await run(() => client.rpc('my_access'));
      return asAccess((data ?? {}) as Record<string, unknown>);
    },
    async joinLounge(nickname) {
      const { data: session } = await client.auth.getSession();
      const memberId = session.session?.user.id;
      if (!memberId) throw new LoungeProblem('not_allowed');
      await run(() =>
        client
          .from('nicknames')
          .upsert({ member_id: memberId, nickname: nickname.trim() }, { onConflict: 'member_id' }),
      );
      await run(() =>
        client.from('consents').insert({
          kind: 'community_rules',
          granted: true,
          wording_version: COMMUNITY_RULES_VERSION,
        }),
      );
    },
    async grantCareConsent() {
      await run(() =>
        client
          .from('consents')
          .insert({ kind: 'care', granted: true, wording_version: CARE_CONSENT_VERSION }),
      );
    },
  };
}
