/**
 * The picture rules she accepts before her first upload. Agreeing saves two consents:
 * profile_photo_rules and profile_photo_public (task 1.12: Lounge members see the photo).
 */
export const PHOTO_RULES = [
  'Use a clear photo of yourself. Only you, no one else in it.',
  'No nudity, suggestive or violent images.',
  'No children, celebrities, logos, ads, screenshots or text on the picture.',
  'Your photo can be seen by other Lounge members next to your nickname. Choose a picture you are happy for them to see.',
  'We remove photos that break these rules, and repeated breaches can close the account.',
] as const;

export const REMOVED_NOTICE =
  'Your photo was removed because it did not follow the picture rules. You can choose a new one.';

export const HIDDEN_NOTICE =
  'Your photo is hidden while we review reports about it. You can keep it or choose a new one.';

export const PHOTO_STEP_TITLE = 'Add your photo';
export const PHOTO_STEP_LINE =
  'Members of the Lounge will see it next to your nickname. You can change it or hide it any time in Me.';
