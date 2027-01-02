/**
 * The Lounge shows other members only through what lounge_authors returns (task 1.12):
 * a nickname and, when allowed, a photo path. This guard fails if any Lounge source
 *  - shows a photo anywhere but LoungeAvatar (no other <img>, no AvatarRing, no own-avatar hooks),
 *  - reaches for real names or emails (profiles, display_name, full_name, email, useAuth),
 *  - or touches health answers or Care data.
 */
const sources = import.meta.glob(
  [
    './screens/lounge/**/*.{ts,tsx}',
    './screens/Lounge.tsx',
    './lounge/**/*.{ts,tsx}',
    '!./**/*.test.{ts,tsx}',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

const AVATAR_FILE = './screens/lounge/LoungeAvatar.tsx';

const hits = (pattern: RegExp, except: string[] = []) =>
  Object.entries(sources)
    .filter(([file, text]) => !except.includes(file) && pattern.test(text))
    .map(([file]) => file);

describe('Lounge privacy guard', () => {
  it('scans the Lounge sources', () => {
    expect(Object.keys(sources)).toEqual(
      expect.arrayContaining([
        './screens/Lounge.tsx',
        AVATAR_FILE,
        './screens/lounge/Circles.tsx',
        './lounge/api.ts',
      ]),
    );
  });

  it('photos appear only through LoungeAvatar', () => {
    expect(hits(/<img\b/, [AVATAR_FILE])).toEqual([]);
    expect(hits(/\bAvatarRing\b|\bHeaderAvatar\b/)).toEqual([]);
    expect(hits(/useAvatar|AvatarProvider|avatar\/fakeApi/)).toEqual([]);
    // The avatar takes a path from lounge_authors, nothing else.
    expect(sources[AVATAR_FILE]).toMatch(/useLoungePhotoUrl\(path\)/);
  });

  it('real names and emails never reach the Lounge', () => {
    expect(
      hits(/display_?name|full_?name|\bemail\b|SAMPLE_MEMBER|useAuth\b|from\('profiles'\)/i),
    ).toEqual([]);
  });

  it('lounge_authors is read for exactly member_id, nickname and avatar_path', () => {
    const api = sources['./lounge/api.ts'];
    const block = api.slice(api.indexOf('async loadAuthors'), api.indexOf('async photoUrl'));
    const fields = [...block.matchAll(/row\.(\w+)/g)].map((m) => m[1]).sort();
    expect([...new Set(fields)]).toEqual(['avatar_path', 'member_id', 'nickname']);
  });

  it('health answers and Care data never appear', () => {
    expect(hits(/survey_answers|health_answers|care_appointments|healthAnswers/)).toEqual([]);
  });
});
