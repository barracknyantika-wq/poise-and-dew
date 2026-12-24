/** UTC instant as an ISO 8601 string (was a Firestore Timestamp in the prototype). */
export type Timestamp = string;

export type SkinType =
  'dry' | 'oily' | 'combination' | 'sensitive' | 'normal' | 'acne-prone' | 'mature';

export type HairType =
  | '1a'
  | '1b'
  | '1c'
  | '2a'
  | '2b'
  | '2c'
  | '3a'
  | '3b'
  | '3c'
  | '4a'
  | '4b'
  | '4c'
  | '1a-1c-straight'
  | '2a-2c-wavy'
  | '3a-3c-curly'
  | '4a-4c-coily';

export type HairPorosity = 'low' | 'medium' | 'high';
export type ScalpType = 'balanced' | 'oily' | 'dry' | 'flaky' | 'sensitive';
export type RoutineBudget = 'express' | 'balanced' | 'ritual';
export type AgeGroup = 'under-18' | '18-29' | '30-44' | '45-59' | '60-plus';
export type PlanTier = 'essential' | 'studio' | 'atelier';
export type BillingCycle = 'monthly' | 'annual';

export type ProductCategory =
  | 'skincare-am'
  | 'skincare-pm'
  | 'waxing-shaving'
  | 'hair-treatment'
  | 'hair-moisturizing'
  | 'nail-treatment'
  | 'lymphatic-drainage'
  | 'massage-spa'
  | 'detox'
  | 'daily-cosmetics'
  | 'spf';

export type RoutineTimeOfDay = 'morning' | 'evening' | 'anytime';

export type CadenceType =
  'daily' | 'alternate' | 'weekly' | 'biweekly' | 'specific-days' | 'as-needed';

export type AppointmentCategory =
  | 'facial-treatment'
  | 'skincare'
  | 'waxing-shaving'
  | 'haircare'
  | 'cosmetics-makeup'
  | 'nails-brows'
  | 'dermatology'
  | 'massage-spa'
  | 'detox';

export type ReminderLeadMinutes = 15 | 30 | 60 | 120 | 1440;
export type AppointmentReminderLead = 0 | 15 | 30 | 60 | 120 | 1440;

export interface ReminderPreferences {
  enabled: boolean;
  browserPushEnabled: boolean;
  skincareTime: string;
  hairTime: string;
  nailTime: string;
  massageSpaTime: string;
  detoxTime: string;
  appointmentLeadMinutes: ReminderLeadMinutes;
}

export const DEFAULT_REMINDER_PREFERENCES: ReminderPreferences = {
  enabled: true,
  browserPushEnabled: false,
  skincareTime: '08:30',
  hairTime: '10:00',
  nailTime: '19:00',
  massageSpaTime: '18:00',
  detoxTime: '19:30',
  appointmentLeadMinutes: 60,
};

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled';
export type SkinFeeling = 'balanced' | 'dry' | 'oily' | 'calm' | 'sensitive' | 'breakout';
export type ScalpFeeling =
  'clean' | 'hydrated' | 'dry' | 'needs-moisture' | 'oily' | 'buildup' | 'itchy';

export const BLUEPRINT_LIMITS = {
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 160,
  PRODUCT_NAME_MAX: 120,
  BRAND_MAX: 80,
  PRODUCT_NOTES_MAX: 300,
  DAILY_NOTE_MAX: 500,
  APPT_TITLE_MAX: 120,
  PROVIDER_MAX: 100,
  LOCATION_MAX: 140,
  APPT_NOTES_MAX: 400,
  SUMMARY_MAX: 600,
  CONCERNS_MAX: 10,
  HAIR_CONCERNS_MAX: 16,
  MEDICAL_HISTORY_MAX: 12,
  CUSTOM_PROTOCOL_LIST_MAX: 12,
  COMPLETED_IDS_MAX: 60,
  COMMUNITY_AUTHOR_MAX: 80,
  COMMUNITY_CONTEXT_MAX: 100,
  COMMUNITY_TITLE_MAX: 120,
  COMMUNITY_PRODUCT_MAX: 100,
  COMMUNITY_BODY_MAX: 800,
  COMMUNITY_TIP_MAX: 200,
  COMMUNITY_REPLY_MAX: 500,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DATE_KEY_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  TIME_PATTERN: /^\d{2}:\d{2}$/,
} as const;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  skinType: SkinType;
  hairType: HairType;
  hairPorosity: HairPorosity;
  scalpType: ScalpType;
  skinConcerns: string[];
  hairConcerns: string[];
  goals: string[];
  routineBudget: RoutineBudget;
  ageGroup?: AgeGroup;
  medicalHistory?: string[];
  reminderPreferences?: ReminderPreferences;
  preferOrganic?: boolean;
  preferredCreams?: string[];
  preferredTreatments?: string[];
  preferredOils?: string[];
  preferredEssentialOils?: string[];
  questionnaireCompleted: boolean;
  planTier: PlanTier;
  billingCycle: BillingCycle;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface RoutineProduct {
  id: string;
  ownerId: string;
  name: string;
  brand: string;
  category: ProductCategory;
  timeOfDay?: RoutineTimeOfDay;
  cadence: CadenceType;
  daysOfWeek: number[];
  stepOrder: number;
  notes: string;
  active: boolean;
  isOrganic?: boolean;
  reminderEnabled?: boolean;
  reminderTime?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DailyLog {
  ownerId: string;
  dateKey: string;
  completedProductIds: string[];
  amCompleted: boolean;
  pmCompleted: boolean;
  hairCompleted: boolean;
  cosmeticsCompleted: boolean;
  skinFeeling: SkinFeeling;
  scalpFeeling: ScalpFeeling;
  dailyNote: string;
  updatedAt?: Timestamp;
}

export interface BeautyAppointment {
  id: string;
  ownerId: string;
  title: string;
  category: AppointmentCategory;
  dateKey: string;
  time: string;
  provider: string;
  location: string;
  price: number;
  status: AppointmentStatus;
  notes: string;
  reminderEnabled?: boolean;
  reminderMinutesBefore?: AppointmentReminderLead;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface QuestionnaireResult {
  id: string;
  ownerId: string;
  skinType: string;
  hairType: string;
  hairPorosity: string;
  scalpType: string;
  skinConcerns: string[];
  hairConcerns: string[];
  expectations: string[];
  routineBudget: RoutineBudget;
  ageGroup?: AgeGroup;
  medicalHistory?: string[];
  preferOrganic?: boolean;
  preferredCreams?: string[];
  preferredTreatments?: string[];
  preferredOils?: string[];
  preferredEssentialOils?: string[];
  recommendedRoutineSummary: string;
  createdAt?: Timestamp;
}

export interface SubscriptionRecord {
  subscriberId: string;
  subscriberEmail: string;
  subscriberName: string;
  planTier: PlanTier;
  billingCycle: BillingCycle;
  priceUsd: number;
  status: 'active' | 'cancelled' | 'past_due' | 'suspended';
  cardLast4: string;
  nextBillingDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InvoiceRecord {
  id: string;
  subscriberId: string;
  subscriberEmail: string;
  planTier: PlanTier;
  billingCycle: BillingCycle;
  amountUsd: number;
  status: 'paid';
  issuedDate: string;
  createdAt?: Timestamp;
}

export type CommunityTopic = 'beauty-hacks' | 'beauty-products' | 'dos-and-donts';

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorCareContext: string;
  topic: CommunityTopic;
  title: string;
  productTested: string;
  body: string;
  doTip: string;
  dontTip: string;
  helpfulCount: number;
  replyCount: number;
  visibility: 'community';
  createdDate: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CommunityReply {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorCareContext: string;
  body: string;
  visibility: 'community';
  createdDate: string;
  createdAt?: Timestamp;
}

export interface CommunityMemberRecord {
  uid: string;
  displayName: string;
  careContext: string;
  agreedGuidelines: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  audience: string;
  monthlyPrice: number;
  annualPrice: number;
  productLimit: number | null;
  monthlyApptLimit: number | null;
  highlights: string[];
}

export const SUBSCRIPTION_PLANS: PlanDefinition[] = [
  {
    tier: 'essential',
    name: 'Essential',
    audience: 'For getting started with daily tracking',
    monthlyPrice: 0,
    annualPrice: 0,
    productLimit: 6,
    monthlyApptLimit: 4,
    highlights: [
      '1 personal skin & hair profile (all ages)',
      'Up to 6 active daily routine & cosmetic items',
      'Up to 4 scheduled appointments per month',
      'Personalized skin, hair, nail & condition care profile',
    ],
  },
  {
    tier: 'studio',
    name: 'Poise & Dew Member',
    audience: 'Full subscriber access · $4/mo or $39/yr',
    monthlyPrice: 4,
    annualPrice: 39,
    productLimit: null,
    monthlyApptLimit: null,
    highlights: [
      'Unlimited skincare, hair, nail, detox & organic essentials tracking',
      'Unlimited dermatologist, salon & massage spa appointments',
      'Custom reminders for skin, hair, nails, spa & detox rituals',
      'Save $9/year (over 2 months free) on annual subscription',
    ],
  },
  {
    tier: 'atelier',
    name: 'Atelier Pro',
    audience: 'For stylists, estheticians & multi-care households',
    monthlyPrice: 10,
    annualPrice: 96,
    productLimit: null,
    monthlyApptLimit: null,
    highlights: [
      'Everything in Poise & Dew Member with priority care presets',
      'Multi-texture hair (1A–4C) & skin protocol templates',
      'Printable & shareable appointment and regimen history',
      'Priority subscriber support & early care tools',
    ],
  },
];

export function formatUsd(amount: number): string {
  return Number.isInteger(amount) ? `$${amount}` : `$${amount.toFixed(2)}`;
}
