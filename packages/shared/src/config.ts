/** Placeholder until Paula supplies the real takedown and reports address (docs/COMPLIANCE.md). */
export const REPORTS_EMAIL_PLACEHOLDER = 'reports@example.com';

export interface AppConfig {
  /** Where members send takedown requests and reports. Never hard-code it in screens. */
  reportsEmail: string;
  /** True while the address is still the placeholder (screens can show "to be confirmed"). */
  reportsEmailIsPlaceholder: boolean;
  /** Google sign in stays 'pending' until the Android signing key exists (Phase 2). */
  googleSignIn: 'enabled' | 'pending';
}

export function readAppConfig(env: Record<string, string | undefined>): AppConfig {
  const reportsEmail = env.VITE_REPORTS_EMAIL?.trim() || REPORTS_EMAIL_PLACEHOLDER;
  return {
    reportsEmail,
    reportsEmailIsPlaceholder: reportsEmail === REPORTS_EMAIL_PLACEHOLDER,
    googleSignIn: env.VITE_GOOGLE_SIGN_IN === 'enabled' ? 'enabled' : 'pending',
  };
}
