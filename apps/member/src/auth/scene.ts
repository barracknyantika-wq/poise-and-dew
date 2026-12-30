/** Shared values for the signed-out photo scene (kept apart so components hot-reload). */

/** The Welcome headline (the first slide's title). */
export const HEADLINES = {
  welcome: 'Your beauty, beautifully planned',
} as const;

/**
 * Three intro slides (design canvas, "Welcome (photo)"). There is one stand-in portrait for now,
 * so each slide frames it differently (`focus` is the object-position); a slide can take its own
 * photo later without changing the screen.
 */
export const WELCOME_SLIDES = [
  {
    eyebrow: 'Your personal beauty planner',
    title: HEADLINES.welcome,
    body: 'Routines, visits and reminders in one calm place, shaped around your skin, hair and nails.',
    focus: '50% 20%',
  },
  {
    eyebrow: 'Routines and reminders',
    title: 'Little rituals, kept',
    body: 'Morning and evening steps, and reminders that arrive even when the app is closed.',
    focus: '38% 30%',
  },
  {
    eyebrow: 'Community Lounge',
    title: 'Swap what works',
    body: 'Talk with women who share your skin, hair and nails, under a nickname.',
    focus: '62% 14%',
  },
] as const;
