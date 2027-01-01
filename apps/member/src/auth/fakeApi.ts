import {
  AuthProblem,
  problem,
  type AuthApi,
  type AuthEvent,
  type AuthUser,
  type CodeKind,
} from './api';
import type { KeyValueStore } from './storage';

/**
 * An in-memory AuthApi for tests and screenshot builds. No network. Codes are always the
 * `code` option (default 123456). `offline` makes every network call fail like a real outage,
 * while the stored session still opens the app.
 */
export interface FakeMember {
  id: string;
  email: string;
  password: string;
  name: string;
  confirmed: boolean;
  surveyCompleted: boolean;
  /** Seen the Welcome screen. Optional: seeded members without it count as welcomed. */
  welcomed?: boolean;
  /** Passed the photo step. Optional: seeded members without it count as done. */
  photoStepSeen?: boolean;
  analytics: boolean | null;
}

export interface FakeAuthApi extends AuthApi {
  members: Map<string, FakeMember>;
  setOffline(offline: boolean): void;
  /** Simulates the server rejecting the refresh token (revoked or expired). */
  revokeSession(): void;
  sentCodes: Array<{ email: string; kind: CodeKind }>;
  /** Codes sent to confirm it's her before deleting. */
  confirmCodes: string[];
  /** Makes the next deletion fail the way the server would. */
  /** 'unavailable' mirrors the delete-account function not being deployed. */
  failDeletion(reason: 'paystack' | 'unavailable' | null): void;
  /** Ids of members whose account was deleted. */
  deleted: string[];
}

export const FAKE_PAYSTACK_MESSAGE =
  "We couldn't cancel your subscription, so nothing was deleted. Please try again in a few minutes, or contact support.";

const SESSION_KEY = 'pnd.fake.session';

export function createFakeAuthApi({
  store,
  members = [],
  code = '123456',
}: {
  store: KeyValueStore;
  members?: FakeMember[];
  code?: string;
}): FakeAuthApi {
  const byEmail = new Map(members.map((m) => [m.email.toLowerCase(), m]));
  const listeners = new Set<(event: AuthEvent, user: AuthUser | null) => void>();
  const sentCodes: Array<{ email: string; kind: CodeKind }> = [];
  const confirmCodes: string[] = [];
  const deleted: string[] = [];
  let offline = false;
  let current: FakeMember | null = null;
  // A fresh sign-in (password or code just re-entered) allows one deletion, like the server's
  // 10 minute window.
  let fresh = false;
  let deletionFailure: 'paystack' | 'unavailable' | null = null;

  const emit = (event: AuthEvent, member: FakeMember | null) => {
    const user = member ? { id: member.id, email: member.email, name: member.name } : null;
    listeners.forEach((l) => l(event, user));
  };
  const online = () => {
    if (offline) throw problem('offline');
  };
  const start = async (member: FakeMember) => {
    current = member;
    fresh = true;
    await store.setItem(SESSION_KEY, member.id);
    emit('signed_in', member);
  };
  const find = (email: string) => byEmail.get(email.trim().toLowerCase());

  return {
    members: byEmail,
    sentCodes,
    confirmCodes,
    deleted,
    failDeletion(reason) {
      deletionFailure = reason;
    },
    setOffline(value) {
      offline = value;
    },
    revokeSession() {
      current = null;
      void store.removeItem(SESSION_KEY);
      emit('signed_out', null);
    },
    async getUser() {
      const id = await store.getItem(SESSION_KEY);
      const member = [...byEmail.values()].find((m) => m.id === id) ?? null;
      current = member;
      fresh = false;
      return member ? { id: member.id, email: member.email, name: member.name } : null;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async signIn(email, password) {
      online();
      const member = find(email);
      if (!member || member.password !== password) throw problem('wrong_credentials');
      if (!member.confirmed) throw problem('email_not_confirmed');
      await start(member);
    },
    async signUp(name, email, password) {
      online();
      if (password.length < 8) throw problem('weak_password');
      if (!find(email)) {
        const member: FakeMember = {
          id: `fake-${byEmail.size + 1}`,
          email: email.trim(),
          password,
          name,
          confirmed: false,
          surveyCompleted: false,
          welcomed: false,
          photoStepSeen: false,
          analytics: null,
        };
        byEmail.set(member.email.toLowerCase(), member);
      }
      sentCodes.push({ email, kind: 'signup' });
      return { needsCode: true };
    },
    async verifyCode(email, given, kind) {
      online();
      const member = find(email);
      if (!member || given !== code) throw problem('invalid_code');
      if (kind === 'signup') member.confirmed = true;
      if (kind === 'recovery') emit('password_recovery', member);
      await start(member);
    },
    async resendCode(email, kind) {
      online();
      sentCodes.push({ email, kind });
    },
    async requestPasswordReset(email) {
      online();
      sentCodes.push({ email, kind: 'recovery' });
    },
    async setNewPassword(password) {
      online();
      if (password.length < 8) throw problem('weak_password');
      if (current) current.password = password;
    },
    async signOut() {
      current = null;
      await store.removeItem(SESSION_KEY);
      emit('signed_out', null);
    },
    async signInWithGoogle() {
      online();
    },
    async loadOnboarding(userId) {
      online();
      const member = [...byEmail.values()].find((m) => m.id === userId);
      return {
        surveyCompleted: member?.surveyCompleted ?? false,
        welcomed: member?.welcomed ?? true,
        photoStepSeen: member?.photoStepSeen ?? true,
      };
    },
    async markWelcomed(userId) {
      online();
      const member = [...byEmail.values()].find((m) => m.id === userId);
      if (member) member.welcomed = true;
    },
    async markPhotoStepSeen(userId) {
      online();
      const member = [...byEmail.values()].find((m) => m.id === userId);
      if (member) member.photoStepSeen = true;
    },
    async loadAnalyticsConsent() {
      online();
      return current?.analytics ?? null;
    },
    async saveAnalyticsConsent(granted) {
      online();
      if (current) current.analytics = granted;
    },
    async confirmWithPassword(email, password) {
      online();
      const member = find(email);
      if (!member || member !== current || member.password !== password) {
        throw problem('wrong_credentials');
      }
      await start(member);
    },
    async sendConfirmCode(email) {
      online();
      confirmCodes.push(email);
    },
    async confirmWithCode(email, given) {
      online();
      const member = find(email);
      if (!member || member !== current || given !== code) throw problem('invalid_code');
      await start(member);
    },
    async deleteAccount() {
      online();
      if (!current || !fresh) throw problem('stale_sign_in');
      if (deletionFailure === 'unavailable') throw problem('delete_blocked');
      if (deletionFailure === 'paystack') {
        throw new AuthProblem('delete_blocked', FAKE_PAYSTACK_MESSAGE);
      }
      const gone = current;
      byEmail.delete(gone.email.toLowerCase());
      deleted.push(gone.id);
      current = null;
      fresh = false;
      await store.removeItem(SESSION_KEY);
      return `ref-${gone.id.slice(0, 8)}`;
    },
  };
}

/** Amara, a returning member, as in the design screens. */
export const DEMO_MEMBER: FakeMember = {
  id: 'a0000000-0000-4000-8000-000000000001',
  email: 'amara@example.test',
  password: 'glow-every-day',
  name: 'Amara',
  confirmed: true,
  surveyCompleted: true,
  analytics: false,
};
