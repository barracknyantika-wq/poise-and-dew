/** The picture rules she accepts once, before her first upload (a consents row). */
export const PHOTO_RULES = [
  'Use a clear photo of yourself. Only you, no one else in it.',
  'No nudity, suggestive or violent images.',
  'No children, celebrities, logos, ads, screenshots or text on the picture.',
  'Your photo is private. It shows only to you and to our moderators, never to other members.',
  'We remove photos that break these rules, and repeated breaches can close the account.',
] as const;

export const REMOVED_NOTICE =
  'Your photo was removed because it did not follow the picture rules. You can choose a new one.';
