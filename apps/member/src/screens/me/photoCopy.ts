/**
 * The picture rules card (task 1.14: three short lines; the full rules are in the Terms).
 * Agreeing saves profile_photo_rules, then profile_photo_public (Lounge members see the photo).
 */
export const PHOTO_RULES = [
  'A clear photo of you, no one else.',
  'Nothing nude, violent or offensive.',
  'Lounge members can see it. Hide it any time in Me.',
] as const;

export const PHOTO_RULES_TERMS_LINK = 'Full rules in the Terms';

export const REMOVED_NOTICE =
  'Your photo was removed for breaking the rules. Add a new one any time.';

export const HIDDEN_NOTICE = 'Your photo is hidden while we review it.';

export const PHOTO_STEP_TITLE = 'Add your photo';
export const PHOTO_STEP_LINE = 'Shown next to your nickname in the Lounge.';
