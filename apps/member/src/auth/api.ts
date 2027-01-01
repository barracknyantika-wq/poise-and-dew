import type { PoiseClient } from '@poise/shared';
import {
  AuthError,
  FunctionsFetchError,
  FunctionsHttpError,
  isAuthApiError,
  isAuthRetryableFetchError,
} from '@supabase/supabase-js';

/** The signed-in member, as much as the app needs. */
export interface AuthUser {
  id: string;
  email: string | null;
  /** How she signs in (from the session's app metadata). */
  provider?: 'email' | 'google';
  /** First name from sign up (or Google), for the Welcome greeting. */
  name?: string | null;
}

export type AuthEvent =
  'signed_in' | 'signed_out' | 'token_refreshed' | 'password_recovery' | 'other';

export type CodeKind = 'signup' | 'recovery';

export type AuthProblemCode =
  | 'wrong_credentials'
  | 'email_not_confirmed'
  | 'weak_password'
  | 'rate_limited'
  | 'invalid_code'
  | 'offline'
  | 'stale_sign_in'
  | 'delete_blocked'
  | 'unknown';

/** A calm, specific reason an auth action failed. Never contains a password or token. */
export class AuthProblem extends Error {
  readonly code: AuthProblemCode;
  constructor(code: AuthProblemCode, message: string) {
    super(message);
    this.name = 'AuthProblem';
    this.code = code;
  }
}

const MESSAGES: Record<AuthProblemCode, string> = {
  wrong_credentials: 'That email and password do not match. Please try again.',
  email_not_confirmed: 'Please confirm your email first. We can send you a new code.',
  weak_password: 'Please choose a password with at least 8 characters.',
  rate_limited: 'Too many tries for now. Please wait a minute and try again.',
  invalid_code: 'That code did not work. Check the latest email or ask for a new code.',
  offline: 'You seem to be offline. Please connect and try again.',
  stale_sign_in: "Please confirm it's you again, then try once more.",
  delete_blocked: 'Nothing was deleted. Please try again in a few minutes, or contact support.',
  unknown: 'Something went wrong on our side. Please try again in a moment.',
};

export function problem(code: AuthProblemCode): AuthProblem {
  return new AuthProblem(code, MESSAGES[code]);
}

/** Maps a Supabase auth error (or a network failure) to an AuthProblem. */
export function toProblem(error: unknown): AuthProblem {
  if (error instanceof AuthProblem) return error;
  if (
    isAuthRetryableFetchError(error) ||
    (error instanceof TypeError && /fetch|network/i.test(error.message))
  ) {
    return problem('offline');
  }
  if (isAuthApiError(error) || error instanceof AuthError) {
    const code = (error as AuthError).code ?? '';
    if (code === 'invalid_credentials') return problem('wrong_credentials');
    if (code === 'email_not_confirmed') return problem('email_not_confirmed');
    if (code === 'weak_password') return problem('weak_password');
    if (code === 'otp_expired' || code === 'otp_disabled' || code === 'bad_code_verifier')
      return problem('invalid_code');
    if (code.startsWith('over_') || (error as AuthError).status === 429)
      return problem('rate_limited');
  }
  return problem('unknown');
}

/** Everything the app needs from Supabase Auth and the two profile facts used for routing. */
export interface Onboarding {
  surveyCompleted: boolean;
  /** She has seen the Welcome screen once (task 1.11). */
  welcomed: boolean;
  /** She has passed the Add your photo step (task 1.12). */
  photoStepSeen: boolean;
}

export interface AuthApi {
  /** Reads the stored session. Works offline. */
  getUser(): Promise<AuthUser | null>;
  onChange(listener: (event: AuthEvent, user: AuthUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  /** Returns whether a confirmation code was emailed (true when email confirmation is on). */
  signUp(name: string, email: string, password: string): Promise<{ needsCode: boolean }>;
  verifyCode(email: string, code: string, kind: CodeKind): Promise<void>;
  resendCode(email: string, kind: CodeKind): Promise<void>;
  requestPasswordReset(email: string): Promise<void>;
  setNewPassword(password: string): Promise<void>;
  /** Signs out on this device; works offline. */
  signOut(): Promise<void>;
  /** Pending until the Android signing key exists (Phase 2); only meaningful on web for now. */
  signInWithGoogle(): Promise<void>;
  /** Whether she has seen Welcome and completed the welcome survey. Needs the network. */
  loadOnboarding(userId: string): Promise<Onboarding>;
  /** Records that she has seen the Welcome screen (profiles.welcomed_at). */
  markWelcomed(userId: string): Promise<void>;
  /** Records that she added a photo or skipped the step (profiles.photo_step_seen_at). */
  markPhotoStepSeen(userId: string): Promise<void>;
  /** Her latest analytics choice, or null when she never chose. */
  loadAnalyticsConsent(): Promise<boolean | null>;
  saveAnalyticsConsent(granted: boolean): Promise<void>;
  /** Re-checks her password just before a sensitive action (gives a fresh sign-in). */
  confirmWithPassword(email: string, password: string): Promise<void>;
  /** Emails her a sign-in code for the same purpose (never creates an account). */
  sendConfirmCode(email: string): Promise<void>;
  confirmWithCode(email: string, code: string): Promise<void>;
  /**
   * Deletes her account through the delete-account Edge Function (needs a fresh sign-in).
   * Returns the deletion reference. Throws `stale_sign_in` or `delete_blocked` (with the
   * server's own words, for example when the subscription could not be cancelled).
   */
  deleteAccount(): Promise<string>;
}

export const ANALYTICS_WORDING_VERSION = 'analytics-v1';

function asUser(
  user:
    | {
        id: string;
        email?: string | null;
        app_metadata?: { provider?: string };
        user_metadata?: Record<string, unknown>;
      }
    | null
    | undefined,
): AuthUser | null {
  if (!user) return null;
  const provider = user.app_metadata?.provider === 'google' ? 'google' : 'email';
  const meta = user.user_metadata ?? {};
  const raw = [meta.display_name, meta.full_name, meta.name].find(
    (v): v is string => typeof v === 'string' && v.trim() !== '',
  );
  // Only the first word: "Amara Wanjiku" greets as "Amara".
  const name = raw ? raw.trim().split(/\s+/)[0].slice(0, 40) : null;
  return { id: user.id, email: user.email ?? null, provider, name };
}

export function createSupabaseAuthApi(client: PoiseClient): AuthApi {
  /** Runs a Supabase call; throws an AuthProblem on error, otherwise returns the response. */
  async function run<R extends { error: unknown }>(fn: () => PromiseLike<R>): Promise<R> {
    let result: R;
    try {
      result = await fn();
    } catch (error) {
      throw toProblem(error);
    }
    if (result.error) throw toProblem(result.error);
    return result;
  }

  return {
    async getUser() {
      const { data } = await client.auth.getSession();
      return asUser(data.session?.user);
    },
    onChange(listener) {
      const { data } = client.auth.onAuthStateChange((event, session) => {
        const mapped: AuthEvent =
          event === 'SIGNED_IN'
            ? 'signed_in'
            : event === 'SIGNED_OUT'
              ? 'signed_out'
              : event === 'TOKEN_REFRESHED'
                ? 'token_refreshed'
                : event === 'PASSWORD_RECOVERY'
                  ? 'password_recovery'
                  : 'other';
        listener(mapped, asUser(session?.user));
      });
      return () => data.subscription.unsubscribe();
    },
    async signIn(email, password) {
      await run(() => client.auth.signInWithPassword({ email, password }));
    },
    async signUp(name, email, password) {
      const { data } = await run(() =>
        client.auth.signUp({ email, password, options: { data: { display_name: name } } }),
      );
      return { needsCode: !data.session };
    },
    async verifyCode(email, code, kind) {
      await run(() =>
        client.auth.verifyOtp({
          email,
          token: code,
          type: kind === 'signup' ? 'signup' : 'recovery',
        }),
      );
    },
    async resendCode(email, kind) {
      if (kind === 'signup') {
        await run(() => client.auth.resend({ type: 'signup', email }));
      } else {
        await run(() => client.auth.resetPasswordForEmail(email));
      }
    },
    async requestPasswordReset(email) {
      await run(() => client.auth.resetPasswordForEmail(email));
    },
    async setNewPassword(password) {
      await run(() => client.auth.updateUser({ password }));
    },
    async signOut() {
      // Local scope: clears this device even when offline.
      await client.auth.signOut({ scope: 'local' });
    },
    async signInWithGoogle() {
      await run(() =>
        client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: window.location.origin },
        }),
      );
    },
    async loadOnboarding(userId) {
      const { data } = await run(() =>
        client
          .from('profiles')
          .select('survey_completed_at, welcomed_at, photo_step_seen_at')
          .eq('id', userId)
          .maybeSingle(),
      );
      return {
        surveyCompleted: Boolean(data?.survey_completed_at),
        welcomed: Boolean(data?.welcomed_at),
        photoStepSeen: Boolean(data?.photo_step_seen_at),
      };
    },
    async markWelcomed(userId) {
      await run(() =>
        client.from('profiles').update({ welcomed_at: new Date().toISOString() }).eq('id', userId),
      );
    },
    async markPhotoStepSeen(userId) {
      await run(() =>
        client
          .from('profiles')
          .update({ photo_step_seen_at: new Date().toISOString() })
          .eq('id', userId),
      );
    },
    async loadAnalyticsConsent() {
      const { data } = await run(() =>
        client
          .from('consents')
          .select('granted')
          .eq('kind', 'analytics')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      );
      return data ? data.granted : null;
    },
    async saveAnalyticsConsent(granted) {
      await run(() =>
        client
          .from('consents')
          .insert({ kind: 'analytics', granted, wording_version: ANALYTICS_WORDING_VERSION }),
      );
    },
    async confirmWithPassword(email, password) {
      await run(() => client.auth.signInWithPassword({ email, password }));
    },
    async sendConfirmCode(email) {
      await run(() => client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } }));
    },
    async confirmWithCode(email, code) {
      await run(() => client.auth.verifyOtp({ email, token: code, type: 'email' }));
    },
    async deleteAccount() {
      const { data, error } = await client.functions.invoke<{ reference: string }>(
        'delete-account',
        { body: { confirm: 'DELETE' } },
      );
      if (!error && data?.reference) return data.reference;
      if (error instanceof FunctionsFetchError) throw problem('offline');
      if (error instanceof FunctionsHttpError) {
        const response = error.context as Response;
        const body = (await response.json().catch(() => null)) as {
          error?: string;
          message?: string;
        } | null;
        if (response.status === 403 || body?.error === 'stale_sign_in') {
          throw problem('stale_sign_in');
        }
        if (response.status === 401) throw problem('stale_sign_in');
        // Not deployed yet (or gone): never show the platform's raw text.
        if (response.status === 404) throw problem('delete_blocked');
        throw new AuthProblem('delete_blocked', body?.message ?? MESSAGES.delete_blocked);
      }
      throw problem('delete_blocked');
    },
  };
}
