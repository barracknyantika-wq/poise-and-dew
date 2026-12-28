import { problem, type AuthApi, type AuthEvent, type AuthUser, type CodeKind } from './api';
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
  analytics: boolean | null;
}

export interface FakeAuthApi extends AuthApi {
  members: Map<string, FakeMember>;
  setOffline(offline: boolean): void;
  /** Simulates the server rejecting the refresh token (revoked or expired). */
  revokeSession(): void;
  sentCodes: Array<{ email: string; kind: CodeKind }>;
}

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
  let offline = false;
  let current: FakeMember | null = null;

  const emit = (event: AuthEvent, member: FakeMember | null) => {
    const user = member ? { id: member.id, email: member.email } : null;
    listeners.forEach((l) => l(event, user));
  };
  const online = () => {
    if (offline) throw problem('offline');
  };
  const start = async (member: FakeMember) => {
    current = member;
    await store.setItem(SESSION_KEY, member.id);
    emit('signed_in', member);
  };
  const find = (email: string) => byEmail.get(email.trim().toLowerCase());

  return {
    members: byEmail,
    sentCodes,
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
      return member ? { id: member.id, email: member.email } : null;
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
    async loadSurveyCompleted(userId) {
      online();
      return [...byEmail.values()].find((m) => m.id === userId)?.surveyCompleted ?? false;
    },
    async loadAnalyticsConsent() {
      online();
      return current?.analytics ?? null;
    },
    async saveAnalyticsConsent(granted) {
      online();
      if (current) current.analytics = granted;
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
