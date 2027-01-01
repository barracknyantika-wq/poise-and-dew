/**
 * Her profile photo is private (task 1.11): only she and moderators see it. This fails if any
 * Lounge (Circles, posts, replies) source imports the avatar module or passes a photo to
 * AvatarRing, so a member's photo can never reach another member.
 */
const lounge = import.meta.glob(
  ['./screens/lounge/**/*.{ts,tsx}', './screens/Lounge.tsx', './lounge/**/*.{ts,tsx}'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
) as Record<string, string>;

describe('the profile photo never reaches the Lounge', () => {
  it('scans the Lounge sources', () => {
    expect(Object.keys(lounge).length).toBeGreaterThan(3);
  });

  it('no Lounge file imports the avatar module or shows a photo', () => {
    const hits = Object.entries(lounge)
      .filter(([, text]) =>
        /from ['"][./]*avatar\/|useAvatar|useAvatarPhoto|ProfilePhoto|AvatarRing[^>]*photo=/.test(
          text,
        ),
      )
      .map(([file]) => file);
    expect(hits).toEqual([]);
  });
});
