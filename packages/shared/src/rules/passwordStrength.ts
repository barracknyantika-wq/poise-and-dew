/**
 * A gentle 0 to 4 strength guide for the sign up password bar. It is only a nudge: the one rule
 * the form enforces is MIN_PASSWORD_LENGTH (the server enforces its own policy too).
 *
 * 0: shorter than 8. Then one point each for: 8 or more characters, 12 or more characters,
 * both lower and upper case letters, and a digit or symbol. A password under 8 is always 0.
 */
export const MIN_PASSWORD_LENGTH = 8;

export type PasswordStrength = 0 | 1 | 2 | 3 | 4;

export function passwordStrength(password: string): PasswordStrength {
  const length = [...password].length;
  if (length < MIN_PASSWORD_LENGTH) return 0;
  let score = 1;
  if (length >= 12) score += 1;
  if (/\p{Ll}/u.test(password) && /\p{Lu}/u.test(password)) score += 1;
  if (/[\p{N}\p{P}\p{S}]/u.test(password)) score += 1;
  return score as PasswordStrength;
}
