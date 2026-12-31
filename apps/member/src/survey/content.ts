// The welcome survey's questions and options (task 1.9). Wording is Paula's, from the prototype's
// English strings; option keys are the prototype's and match the survey_answers columns.
// Kept in one module so the strings can move into i18n later.

export interface Option {
  value: string;
  label: string;
  detail?: string;
}

export const SURVEY_TOTAL_STEPS = 7;

export const STEP_LABELS = [
  'Name',
  'Skin',
  'Hair & Nails',
  'Frequency',
  'Conditions',
  'Goals',
  'Ready',
] as const;

export const NAME_STEP = {
  title: 'What is your name?',
  sub: 'We will use your name to personalize your daily care calendar, routines, and gentle reminders.',
  placeholder: 'Enter your preferred name',
};

export const SKIN_STEP = {
  title: 'What is your skin type?',
  sub: 'Select the option that best describes how your skin feels most days.',
};

export const SKIN_OPTIONS: Option[] = [
  {
    value: 'normal',
    label: 'Normal',
    detail: 'Balanced oil and hydration with minimal reactivity',
  },
  { value: 'dry', label: 'Dry', detail: 'Tightness, flaking, or compromised moisture barrier' },
  { value: 'oily', label: 'Oily', detail: 'Excess sebum across T-zone and cheeks by midday' },
  {
    value: 'combination',
    label: 'Combination',
    detail: 'Oily T-zone paired with normal or dry cheeks',
  },
  {
    value: 'sensitive',
    label: 'Sensitive',
    detail: 'Prone to redness, stinging, or fragrance reactivity',
  },
  {
    value: 'acne-prone',
    label: 'Acne-Prone',
    detail: 'Congested pores, blemishes, or hormonal breakouts',
  },
  {
    value: 'mature',
    label: 'Mature / Dehydrated',
    detail: 'Loss of elasticity, fine lines, or dullness',
  },
];

export const HAIR_NAIL_STEP = {
  title: 'What is your hair and nail type?',
  sub: 'Select your hair texture (Type 1A through 4C), porosity, scalp balance, and nail profile.',
  hairPatternLabel: 'Hair Pattern (Type 1A–4C)',
  porosityLabel: 'Hair Porosity',
  scalpLabel: 'Scalp Type',
  nailLabel: 'Nail Type',
};

export const HAIR_PATTERN_OPTIONS: Option[] = [
  { value: '1a', label: '1A', detail: 'Fine Straight' },
  { value: '1b', label: '1B', detail: 'Medium Straight' },
  { value: '1c', label: '1C', detail: 'Coarse Straight' },
  { value: '2a', label: '2A', detail: 'Loose Soft Waves' },
  { value: '2b', label: '2B', detail: 'Defined S-Waves' },
  { value: '2c', label: '2C', detail: 'Thick Coarse Waves' },
  { value: '3a', label: '3A', detail: 'Loose Spiral Curls' },
  { value: '3b', label: '3B', detail: 'Springy Ringlets' },
  { value: '3c', label: '3C', detail: 'Tight Corkscrew Curls' },
  { value: '4a', label: '4A', detail: 'Soft Defined Coils' },
  { value: '4b', label: '4B', detail: 'Z-Pattern Coily' },
  { value: '4c', label: '4C', detail: 'Tightly Coiled Afro Hair' },
];

export const POROSITY_OPTIONS: Option[] = [
  { value: 'low', label: 'Low Porosity' },
  { value: 'medium', label: 'Medium Porosity' },
  { value: 'high', label: 'High Porosity' },
];

export const SCALP_OPTIONS: Option[] = [
  { value: 'balanced', label: 'Balanced Scalp' },
  { value: 'oily', label: 'Oily / Buildup-Prone' },
  { value: 'dry', label: 'Dry / Tight Scalp' },
  { value: 'flaky', label: 'Flaky / Seborrheic' },
  { value: 'sensitive', label: 'Sensitive / Tender' },
];

export const NAIL_OPTIONS: Option[] = [
  { value: 'strong', label: 'Natural & Strong' },
  { value: 'soft', label: 'Thin, Soft or Peeling' },
  { value: 'brittle', label: 'Dry, Brittle or Splitting' },
  { value: 'ridged', label: 'Ridged or Slow-Growing' },
  { value: 'enhanced', label: 'Gel, Acrylic or Dip-Treated' },
];

export const FREQUENCY_STEP = {
  title: 'How often do you do hair & nail treatments?',
  sub: 'Choose your preferred treatment rhythm so we can organize your reminders and calendar.',
  hairLabel: 'Hair Treatment & Wash-Day Frequency',
  nailLabel: 'Nail Care & Cuticle Treatment Frequency',
};

export const FREQUENCY_OPTIONS: Option[] = [
  { value: 'daily', label: 'Every day' },
  { value: 'alternate', label: 'Every other day' },
  { value: 'biweekly', label: 'Twice a week' },
  { value: 'weekly', label: 'Once a week' },
  { value: 'fortnightly', label: 'Every 2 weeks' },
  { value: 'monthly', label: 'Once a month' },
];

export const CONDITIONS_STEP = {
  title: 'Any underlying skin, hair, or nail conditions?',
  sub: 'Select any past or current conditions so Poise and Dew keeps your personalized care mindful.',
  none: 'None — no underlying skin, hair, or nail conditions',
  skinLabel: 'Skin Conditions',
  hairLabel: 'Hair & Scalp Conditions',
  nailLabel: 'Nail Conditions',
  noteLabel: 'Additional Care Note (Optional)',
  notePlaceholder: 'e.g., Allergies, topical prescriptions, or areas needing extra care',
  limit: 'You can choose up to 12.',
  declined: "That's fine. You can add these later from Me, Privacy and consent.",
};

/** Our own wording (not the prototype's): the consent asked before any health question. */
export const HEALTH_CONSENT = {
  title: 'Before we ask about your health',
  body: [
    'These questions are optional.',
    'We store your answers only with your consent. Only you can see them, and we never share them.',
    'You can withdraw any time in Me, Privacy and consent, and we delete them straight away.',
  ],
  agree: 'I agree',
  notNow: 'Not now',
};

export const HEALTH_WORDING_VERSION = 'health-v1';
/** health_answers.conditions holds at most 12 items. */
export const MAX_CONDITIONS = 12;
export const MAX_NOTE = 80;

export const CONDITION_GROUPS: { key: 'skin' | 'hair' | 'nail'; options: string[] }[] = [
  {
    key: 'skin',
    options: [
      'Eczema / Atopic Dermatitis',
      'Psoriasis or Seborrheic Dermatitis',
      'Rosacea or Chronic Facial Redness',
      'Cystic or Hormonal Acne History',
      'Melasma or Post-Inflammatory Marks',
      'Contact Allergies / Fragrance Sensitivity',
      'Prior Prescription Retinoids or Isotretinoin',
    ],
  },
  {
    key: 'hair',
    options: [
      'Alopecia, Traction or Patchy Hair Loss',
      'Post-Partum or Thyroid-Related Shedding',
      'Chronic Scalp Flaking / Seborrheic Scalp',
      'Chemical, Relaxer or Bleach Breakage',
    ],
  },
  {
    key: 'nail',
    options: [
      'Onycholysis (Nail Plate Lifting)',
      'Fungal Nail Sensitivity',
      'Chronic Nail Splitting / Peeling',
      'Eczema / Dermatitis Around Cuticles',
      'Paronychia / Cuticle Inflammation',
    ],
  },
];

export const GOALS_STEP = {
  title: 'What are your beauty & care goals?',
  sub: 'Select every goal that reflects what you want from Poise and Dew.',
};

export const GOAL_OPTIONS: Option[] = [
  { value: 'calendar', label: 'Have a personalized beauty calendar.' },
  { value: 'regimen', label: 'Track the best personal beauty regimen.' },
  {
    value: 'schedule',
    label: 'Keep an organized schedule of reminders and beauty care history for appointment dates.',
  },
  { value: 'consistency', label: 'Maintain consistency in beauty routines.' },
  {
    value: 'community',
    label: 'Join the Poise and Dew community and share similar beauty hacks and interests.',
  },
  { value: 'performance', label: 'Monitor beauty product efficiency and performance.' },
  { value: 'elegant', label: 'Maintain an elegant and classy personalized routine.' },
];

export const SUMMARY_STEP = {
  tag: 'Your Personal Welcome Is Complete',
  title: (name: string) => `Welcome, ${name}`,
  defaultName: 'Dear Guest',
  hairNails: 'Hair & Nails',
  frequency: 'Treatment Frequency',
  conditions: 'Underlying Conditions',
  goals: 'Goals',
  skin: 'Skin',
  notAnswered: 'Skipped',
  notShared: 'Not shared',
  finish: 'Finish',
};

export const labelOf = (options: Option[], value: string | null | undefined) =>
  options.find((o) => o.value === value)?.label ?? null;
