// Lounge nicknames (task 1.6). Members post under a nickname, never their name. The database
// enforces the same shape (3 to 24 characters, letters, digits, dot, dash, underscore, starting
// with a letter or digit), uniqueness, and the real-name and 30 day rules.

export const NICKNAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{2,23}$/;

const FIRST = [
  'Dewy',
  'Petal',
  'Aloe',
  'Velvet',
  'Honey',
  'Silk',
  'Amber',
  'Satin',
  'Coco',
  'Golden',
];
const SECOND = ['Rose', 'Glow', 'Bloom', 'Lily', 'Dew', 'Shea', 'Pearl', 'Moon', 'Iris', 'Fern'];

/** A nickname problem the app can explain before asking the server, or null when it is fine. */
export function nicknameProblem(nickname: string): 'length' | 'characters' | null {
  const value = nickname.trim();
  if (value.length < 3 || value.length > 24) return 'length';
  if (!NICKNAME_PATTERN.test(value)) return 'characters';
  return null;
}

/**
 * Suggested nicknames such as "DewyRose42": two soft words and a number, all distinct and all
 * valid. `random` returns values in [0, 1) and is injectable for tests.
 */
export function suggestNicknames(count = 4, random: () => number = Math.random): string[] {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length) % list.length]!;
  const out = new Set<string>();
  for (let guard = 0; out.size < count && guard < count * 20; guard += 1) {
    const number = 1 + (Math.floor(random() * 99) % 99);
    out.add(`${pick(FIRST)}${pick(SECOND)}${number}`);
  }
  return [...out];
}
