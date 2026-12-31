// "For you" cards on Today (task 1.6): routine suggestions chosen from her survey answers.
// Pure functions, no I/O. The suggestion wording is a draft for Paula to review; the survey's
// own questions and options are locked client content and are only read here.

/** Her survey answers, using the prototype's option keys (survey_answers columns). */
export interface SurveyAnswers {
  skinType?: string | null;
  hairType?: string | null;
  hairPorosity?: string | null;
  nailType?: string | null;
  scalpType?: string | null;
  hairFrequency?: string | null;
  nailFrequency?: string | null;
  goals?: readonly string[];
}

export type ForYouArea = 'hair' | 'skin' | 'nails';
export type StepPart = 'morning' | 'evening' | 'weekly';

export interface ForYouCard {
  /** Stable id; a routine step added from this card keeps it as `suggestionId`. */
  id: string;
  area: ForYouArea;
  tag: string;
  title: string;
  /** One line that says which of her answers led here. */
  reason: string;
  minutes: number;
  frequency: 'daily' | 'weekly';
  part: StepPart;
  /** For weekly steps: the day it goes on. */
  weekday?: 'Sunday' | 'Wednesday';
  /** "Add to Sunday routine", "Add to morning routine"... */
  actionLabel: string;
  /** The routine step created when she taps the button. */
  step: { name: string; detail: string; time: string; part: StepPart };
}

/** A step already in her routine; `suggestionId` is set when it came from a card. */
export interface ExistingStep {
  suggestionId?: string | null;
}

export const MAX_FOR_YOU_CARDS = 3;

const TAGS: Record<ForYouArea, string> = {
  hair: 'For your hair',
  skin: 'For your skin',
  nails: 'For your nails',
};

type Draft = Omit<ForYouCard, 'tag' | 'actionLabel' | 'area' | 'step'> & {
  stepName: string;
  stepDetail: string;
  time: string;
};

function actionLabel(part: StepPart, weekday?: string) {
  if (part === 'weekly') return `Add to ${weekday ?? 'weekly'} routine`;
  return `Add to ${part} routine`;
}

function finish(area: ForYouArea, d: Draft): ForYouCard {
  const { stepName, stepDetail, time, ...rest } = d;
  return {
    ...rest,
    area,
    tag: TAGS[area],
    actionLabel: actionLabel(d.part, d.weekday),
    step: {
      name: stepName,
      detail: d.weekday ? `${d.weekday}s` : stepDetail,
      time,
      part: d.part,
    },
  };
}

/** Hair pattern family from the survey's hair type key (1a to 4c, or the grouped values). */
export function hairFamily(hairType: string | null | undefined) {
  const first = hairType?.trim().charAt(0);
  if (first === '1') return 'straight';
  if (first === '2') return 'wavy';
  if (first === '3') return 'curly';
  if (first === '4') return 'coily';
  return null;
}

function hairCard(answers: SurveyAnswers): ForYouCard | null {
  const family = hairFamily(answers.hairType);
  if (!family) return null;
  const porosity = answers.hairPorosity;
  const withPorosity =
    porosity === 'high'
      ? `${family} and loses moisture quickly`
      : porosity === 'low'
        ? `${family} and slow to absorb moisture`
        : family;
  const reason = `Because you told us your hair is ${withPorosity}.`;
  if (family === 'coily' || family === 'curly') {
    return finish('hair', {
      id: 'hair-deep-moisture-mask',
      title: 'Sunday deep moisture mask',
      reason,
      minutes: 20,
      frequency: 'weekly',
      part: 'weekly',
      weekday: 'Sunday',
      stepName: 'Deep moisture mask',
      stepDetail: 'Sundays',
      time: '6:00 PM',
    });
  }
  if (family === 'wavy') {
    return finish('hair', {
      id: 'hair-light-mask',
      title: 'Light weekly hair mask',
      reason,
      minutes: 15,
      frequency: 'weekly',
      part: 'weekly',
      weekday: 'Sunday',
      stepName: 'Light hair mask',
      stepDetail: 'Sundays',
      time: '6:00 PM',
    });
  }
  return finish('hair', {
    id: 'hair-scalp-cleanse',
    title: 'Midweek scalp cleanse',
    reason,
    minutes: 10,
    frequency: 'weekly',
    part: 'weekly',
    weekday: 'Wednesday',
    stepName: 'Scalp cleanse',
    stepDetail: 'Wednesdays',
    time: '8:00 PM',
  });
}

const SKIN: Record<string, Omit<Draft, 'reason'> & { why: string }> = {
  combination: {
    id: 'skin-gel-spf',
    title: 'SPF before you step out',
    why: 'Because your skin is combination, a light gel SPF suits it best.',
    minutes: 1,
    frequency: 'daily',
    part: 'morning',
    stepName: 'Gel SPF 30+',
    stepDetail: 'Light gel texture',
    time: '7:15 AM',
  },
  oily: {
    id: 'skin-oil-free-spf',
    title: 'Oil-free SPF every morning',
    why: 'Because your skin is oily, an oil-free SPF keeps shine down.',
    minutes: 1,
    frequency: 'daily',
    part: 'morning',
    stepName: 'Oil-free SPF 30+',
    stepDetail: 'Matte finish',
    time: '7:15 AM',
  },
  normal: {
    id: 'skin-daily-spf',
    title: 'SPF before you step out',
    why: 'Because your skin is balanced, daily SPF is the one step to keep.',
    minutes: 1,
    frequency: 'daily',
    part: 'morning',
    stepName: 'SPF 30+',
    stepDetail: 'Every morning',
    time: '7:15 AM',
  },
  dry: {
    id: 'skin-hydrating-serum',
    title: 'Hydrating serum on damp skin',
    why: 'Because your skin is dry, a serum on damp skin holds water in.',
    minutes: 2,
    frequency: 'daily',
    part: 'morning',
    stepName: 'Hydrating serum',
    stepDetail: 'On damp skin',
    time: '7:05 AM',
  },
  sensitive: {
    id: 'skin-fragrance-free-moisturiser',
    title: 'Fragrance-free night cream',
    why: 'Because your skin is sensitive, a fragrance-free cream calms it overnight.',
    minutes: 2,
    frequency: 'daily',
    part: 'evening',
    stepName: 'Fragrance-free night cream',
    stepDetail: 'Calming',
    time: '9:10 PM',
  },
  'acne-prone': {
    id: 'skin-gentle-cleanse',
    title: 'Gentle cleanse every evening',
    why: 'Because your skin is acne-prone, a gentle evening cleanse clears the day.',
    minutes: 2,
    frequency: 'daily',
    part: 'evening',
    stepName: 'Gentle cleanser',
    stepDetail: 'Non-stripping',
    time: '9:00 PM',
  },
  mature: {
    id: 'skin-rich-night-cream',
    title: 'Rich night cream before bed',
    why: 'Because you chose mature skin, a richer night cream helps it feel supple.',
    minutes: 2,
    frequency: 'daily',
    part: 'evening',
    stepName: 'Rich night cream',
    stepDetail: 'Nourishing',
    time: '9:10 PM',
  },
};

function skinCard(answers: SurveyAnswers): ForYouCard | null {
  const s = answers.skinType ? SKIN[answers.skinType] : undefined;
  if (!s) return null;
  const { why, ...draft } = s;
  return finish('skin', { ...draft, reason: why });
}

const NAILS: Record<string, (Omit<Draft, 'reason'> & { why: string }) | null> = {
  // Natural and strong: nothing to add (a deliberate no-card).
  strong: null,
  soft: {
    id: 'nails-cuticle-oil',
    title: 'Cuticle oil every evening',
    why: 'Because your nails are soft or peeling, oil each night helps them grow stronger.',
    minutes: 2,
    frequency: 'daily',
    part: 'evening',
    stepName: 'Cuticle oil',
    stepDetail: 'Massage into each nail',
    time: '9:15 PM',
  },
  brittle: {
    id: 'nails-cuticle-oil',
    title: 'Cuticle oil every evening',
    why: 'Because your nails are brittle, oil each night keeps them flexible.',
    minutes: 2,
    frequency: 'daily',
    part: 'evening',
    stepName: 'Cuticle oil',
    stepDetail: 'Massage into each nail',
    time: '9:15 PM',
  },
  ridged: {
    id: 'nails-gentle-buff',
    title: 'Gentle buff once a week',
    why: 'Because your nails are ridged, a light buff evens the surface.',
    minutes: 5,
    frequency: 'weekly',
    part: 'weekly',
    weekday: 'Wednesday',
    stepName: 'Gentle nail buff',
    stepDetail: 'Wednesdays',
    time: '8:30 PM',
  },
  enhanced: {
    id: 'nails-gel-care',
    title: 'Cuticle oil around your gel',
    why: 'Because you wear gel or acrylic nails, oil keeps the skin around them healthy.',
    minutes: 1,
    frequency: 'daily',
    part: 'evening',
    stepName: 'Cuticle oil',
    stepDetail: 'Around gel nails',
    time: '9:15 PM',
  },
};

function nailsCard(answers: SurveyAnswers): ForYouCard | null {
  const n = answers.nailType ? NAILS[answers.nailType] : undefined;
  if (!n) return null;
  const { why, ...draft } = n;
  return finish('nails', { ...draft, reason: why });
}

/**
 * Up to three cards, one per area in the order hair, skin, nails. Cards she already added to
 * her routine are left out. No answers, no cards.
 */
export function forYouCards(
  answers: SurveyAnswers | null | undefined,
  existing: ExistingStep[] = [],
): ForYouCard[] {
  if (!answers) return [];
  const added = new Set(existing.map((s) => s.suggestionId).filter(Boolean));
  return [hairCard(answers), skinCard(answers), nailsCard(answers)]
    .filter((c): c is ForYouCard => c !== null && !added.has(c.id))
    .slice(0, MAX_FOR_YOU_CARDS);
}
