import {
  DEFAULT_REMINDER_PREFERENCES,
  type AgeGroup,
  type AppointmentCategory,
  type AppointmentReminderLead,
  type BeautyAppointment,
  type CadenceType,
  type HairPorosity,
  type HairType,
  type ProductCategory,
  type ReminderPreferences,
  type RoutineBudget,
  type RoutineProduct,
  type RoutineTimeOfDay,
  type ScalpType,
  type SkinType,
} from '../types/beauty';

export const AGE_GROUP_OPTIONS: { value: AgeGroup; label: string; summary: string }[] = [
  {
    value: 'under-18',
    label: 'Under 18 (Teen & Youth)',
    summary: 'Gentle non-stripping cleansers, daily SPF, and simple habit-building',
  },
  {
    value: '18-29',
    label: '18–29 (Preventive & Balance)',
    summary: 'Barrier protection, blemish/oil balance, and texture-focused moisture',
  },
  {
    value: '30-44',
    label: '30–44 (Radiance & Repair)',
    summary: 'Antioxidants, targeted evening actives, and scalp/strand resilience',
  },
  {
    value: '45-59',
    label: '45–59 (Hormonal & Firmness)',
    summary: 'Deep lipid replenishment, hydration locking, and thinning/edge support',
  },
  {
    value: '60-plus',
    label: '60+ (Mature & Comfort)',
    summary: 'Rich soothing emollients, gentle cleansing, and annual skin checkups',
  },
];

export const MEDICAL_CONDITION_HISTORY_LIST = [
  'Eczema / Atopic Dermatitis',
  'Psoriasis or Seborrheic Dermatitis',
  'Rosacea or Chronic Facial Redness',
  'Cystic or Hormonal Acne History',
  'Alopecia, Traction or Patchy Hair Loss',
  'Post-Partum or Thyroid-Related Shedding',
  'Melasma or Post-Inflammatory Marks',
  'Contact Allergies / Fragrance Sensitivity',
  'Prior Prescription Retinoids or Isotretinoin',
  'Under Active Dermatologist / Trichologist Care',
  'Annual Skin Check / Sun Damage Screening',
];

export const SKIN_TYPE_OPTIONS: { value: SkinType; label: string; summary: string }[] = [
  {
    value: 'normal',
    label: 'Normal',
    summary: 'Balanced oil and hydration with minimal reactivity',
  },
  { value: 'dry', label: 'Dry', summary: 'Tightness, flaking, or compromised moisture barrier' },
  { value: 'oily', label: 'Oily', summary: 'Excess sebum across T-zone and cheeks by midday' },
  {
    value: 'combination',
    label: 'Combination',
    summary: 'Oily T-zone paired with normal or dry cheeks',
  },
  {
    value: 'sensitive',
    label: 'Sensitive',
    summary: 'Prone to redness, stinging, or fragrance reactivity',
  },
  {
    value: 'acne-prone',
    label: 'Acne-Prone',
    summary: 'Congested pores, blemishes, or hormonal breakouts',
  },
  {
    value: 'mature',
    label: 'Mature / Dehydrated',
    summary: 'Loss of elasticity, fine lines, or dullness',
  },
];

export interface HairPatternOption {
  value: HairType;
  code: string;
  family:
    'Straight (Type 1)' | 'Wavy (Type 2)' | 'Curly (Type 3)' | 'Coily / Afro-Textured (Type 4)';
  label: string;
  summary: string;
}

export const HAIR_PATTERN_OPTIONS: HairPatternOption[] = [
  {
    value: '1a',
    code: '1A',
    family: 'Straight (Type 1)',
    label: 'Type 1A · Fine Straight',
    summary:
      'Soft, silky, flat strands (common in fine Caucasian & East Asian hair); easily weighed down.',
  },
  {
    value: '1b',
    code: '1B',
    family: 'Straight (Type 1)',
    label: 'Type 1B · Medium Straight',
    summary:
      'Straight with natural body and subtle bend at the ends; balances lightweight moisture.',
  },
  {
    value: '1c',
    code: '1C',
    family: 'Straight (Type 1)',
    label: 'Type 1C · Coarse Straight',
    summary:
      'Thick, dense straight strands prone to frizz; thrives on smoothing serums and light masks.',
  },
  {
    value: '2a',
    code: '2A',
    family: 'Wavy (Type 2)',
    label: 'Type 2A · Loose Soft Waves',
    summary:
      'Subtle tousled S-waves from mid-length down; prefers airy hydrating mists over heavy creams.',
  },
  {
    value: '2b',
    code: '2B',
    family: 'Wavy (Type 2)',
    label: 'Type 2B · Defined S-Waves',
    summary:
      'Defined waves starting near the crown with halo frizz; responds well to curl milk & light gel.',
  },
  {
    value: '2c',
    code: '2C',
    family: 'Wavy (Type 2)',
    label: 'Type 2C · Thick Coarse Waves',
    summary:
      'Deep, thick waves with occasional ringlets; needs richer conditioning and humidity sealing.',
  },
  {
    value: '3a',
    code: '3A',
    family: 'Curly (Type 3)',
    label: 'Type 3A · Loose Spiral Curls',
    summary:
      'Large, buoyant sidewalk-chalk-sized loops; thrives on lightweight leave-in and curl cream.',
  },
  {
    value: '3b',
    code: '3B',
    family: 'Curly (Type 3)',
    label: 'Type 3B · Springy Ringlets',
    summary:
      'Dense, marker-sized spiral ringlets prone to dryness; needs layered cream and oil sealing.',
  },
  {
    value: '3c',
    code: '3C',
    family: 'Curly (Type 3)',
    label: 'Type 3C · Tight Corkscrew Curls',
    summary:
      'Tightly packed pencil-sized curls (common in mixed & textured hair); needs deep moisture.',
  },
  {
    value: '4a',
    code: '4A',
    family: 'Coily / Afro-Textured (Type 4)',
    label: 'Type 4A · Soft Defined Coils',
    summary:
      'Springy S-pattern coils (Afro-textured hair); retains moisture well with LOC/LCO layering.',
  },
  {
    value: '4b',
    code: '4B',
    family: 'Coily / Afro-Textured (Type 4)',
    label: 'Type 4B · Z-Pattern Coily',
    summary:
      'Tight Z-angled coils with high shrinkage; benefits from creamy leave-ins and butter sealants.',
  },
  {
    value: '4c',
    code: '4C',
    family: 'Coily / Afro-Textured (Type 4)',
    label: 'Type 4C · Tightly Coiled Afro Hair',
    summary:
      'Ultra-dense, delicate coils with maximum shrinkage; needs frequent water misting, rich sealants & steam.',
  },
];

// Backward-compatible summary list
export const HAIR_TYPE_OPTIONS: { value: HairType; label: string; summary: string }[] = [
  ...HAIR_PATTERN_OPTIONS.map((p) => ({
    value: p.value,
    label: p.label,
    summary: p.summary,
  })),
  {
    value: '1a-1c-straight',
    label: 'Type 1 (1A–1C) Straight',
    summary: 'Sleek strands from root to tip',
  },
  {
    value: '2a-2c-wavy',
    label: 'Type 2 (2A–2C) Wavy',
    summary: 'Gentle S-waves prone to frizz or weighing down',
  },
  {
    value: '3a-3c-curly',
    label: 'Type 3 (3A–3C) Curly',
    summary: 'Defined spirals needing moisture and frizz control',
  },
  {
    value: '4a-4c-coily',
    label: 'Type 4 (4A–4C) Coily / Afro-Textured',
    summary: 'Tight coils requiring rich emollients & sealing',
  },
];

export function getHairTypeLabel(hairType: HairType): string {
  return HAIR_TYPE_OPTIONS.find((h) => h.value === hairType)?.label ?? hairType.toUpperCase();
}

export function getHairFamily(hairType: HairType): 'straight' | 'wavy' | 'curly' | 'coily' {
  if (hairType.startsWith('1')) return 'straight';
  if (hairType.startsWith('2')) return 'wavy';
  if (hairType.startsWith('3')) return 'curly';
  return 'coily';
}

export const POROSITY_OPTIONS: { value: HairPorosity; label: string; summary: string }[] = [
  {
    value: 'low',
    label: 'Low Porosity',
    summary: 'Tightly bound cuticles; prefers warm/steam hydration & light oils',
  },
  {
    value: 'medium',
    label: 'Medium Porosity',
    summary: 'Balanced cuticle absorption and moisture retention',
  },
  {
    value: 'high',
    label: 'High Porosity',
    summary: 'Raised cuticles from texture or processing; needs protein + butter sealing',
  },
];

export const SCALP_OPTIONS: { value: ScalpType; label: string; summary: string }[] = [
  { value: 'balanced', label: 'Balanced Scalp', summary: 'Comfortable between wash days' },
  {
    value: 'oily',
    label: 'Oily / Buildup-Prone',
    summary: 'Needs gentle clarifying every 3–5 days',
  },
  {
    value: 'dry',
    label: 'Dry / Tight Scalp',
    summary: 'Benefits from pre-wash scalp oil and sulfate-free cleansing',
  },
  {
    value: 'flaky',
    label: 'Flaky / Seborrheic',
    summary: 'Needs targeted pyrithione or salicylic scalp care',
  },
  {
    value: 'sensitive',
    label: 'Sensitive / Tender',
    summary: 'Fragrance-free soothing tonic and low-tension styling',
  },
];

export const SKIN_CONCERN_LIST = [
  'Hyperpigmentation & Dark Spots',
  'Hormonal Breakouts',
  'Redness & Barrier Repair',
  'Fine Lines & Firmness',
  'Dehydration & Dullness',
  'Enlarged Pores & Texture',
  'Eczema / Reactive Patches',
  'Sun Protection & Prevention',
];

export const HAIR_TREATMENT_HISTORY_LIST = [
  'Natural / Unprocessed Texture',
  'Protective Styles (Braids, Twists, Locs)',
  'Color-Treated / Highlighted / Bleached',
  'Relaxed, Texturized or Keratin-Treated',
  'Regular Silk Press / Blowout / Heat Styling',
  'Fine Strands (Easily Weighed Down)',
  'Thick / High-Density Strands',
];

export const HAIR_CONCERN_LIST = [
  'Dryness, Brittleness & High Shrinkage',
  'Frizz & Humidity Control',
  'Split Ends & Single-Strand Knots',
  'Scalp Buildup, Dryness or Flaking',
  'Color / Bleach or Chemical Damage',
  'Heat Styling Stress & Breakage',
  'Thinning, Post-Partum or Edge Care',
  'Protein-Moisture Balance & Elasticity',
  'Curl / Coil Definition & Hold',
  'Oily Roots with Dry Mid-Lengths',
];

export const HAIR_MOISTURIZING_PREFERENCES = [
  'LOC Method (Liquid → Oil → Cream)',
  'LCO Method (Liquid → Cream → Oil)',
  'Lightweight Hydrating Mist & Ends Serum',
  'Protective Style Mist & Scalp Oiling',
  'Weekly Steam Mask + Mid-Week Refresh',
];

export const EXPECTATION_LIST = [
  'Clearer, calmer skin barrier in 4 weeks',
  'Consistent morning & night skincare habit',
  'Longer hair moisture retention between wash days',
  'Stronger hair strands with less breakage & shedding',
  'Streamlined daily cosmetics that do not clog pores',
  'Never miss a salon, hair treatment, or facial visit',
  'Track active skin & hair treatments without over-processing',
];

export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  'skincare-am': 'Morning Skincare',
  'skincare-pm': 'Evening Skincare',
  spf: 'Daily SPF',
  'waxing-shaving': 'Waxing & Shaving Care',
  'hair-treatment': 'Hair Treatments & Wash Day',
  'hair-moisturizing': 'Hair Moisturizing & Sealing',
  'nail-treatment': 'Nail Treatments & Cuticle Care',
  'lymphatic-drainage': 'Lymphatic Drainage',
  'massage-spa': 'Massage & Spa Rituals',
  detox: 'Detox & Clarifying Rituals',
  'daily-cosmetics': 'Daily Cosmetics',
};

export const ROUTINE_TIME_LABELS: Record<RoutineTimeOfDay, string> = {
  morning: 'Morning (AM)',
  evening: 'Evening (PM)',
  anytime: 'Anytime',
};

export function getEffectiveTimeOfDay(product: {
  category: ProductCategory;
  timeOfDay?: RoutineTimeOfDay;
}): RoutineTimeOfDay {
  if (product.timeOfDay) return product.timeOfDay;
  if (product.category === 'skincare-pm') return 'evening';
  if (
    product.category === 'skincare-am' ||
    product.category === 'spf' ||
    product.category === 'daily-cosmetics'
  ) {
    return 'morning';
  }
  return 'anytime';
}

export const APPOINTMENT_CATEGORY_LABELS: Record<AppointmentCategory, string> = {
  'facial-treatment': 'Facial Treatment',
  skincare: 'Skin Care Treatment',
  'waxing-shaving': 'Waxing & Hair Removal',
  haircare: 'Hair Treatment, Salon & Styling',
  'nails-brows': 'Nail Treatment, Mani/Pedi & Brows',
  'massage-spa': 'Massage & Spa Therapy',
  detox: 'Detox Spa, Sauna & Lymphatic Reset',
  dermatology: 'Dermatology & Trichology',
  'cosmetics-makeup': 'Makeup & Color Match',
};

export const APPOINTMENT_LEAD_OPTIONS: { value: AppointmentReminderLead; label: string }[] = [
  { value: 0, label: 'At visit start time' },
  { value: 15, label: '15 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 120, label: '2 hours before' },
  { value: 1440, label: '1 day before' },
];

export type ReminderCareGroup = 'skincare' | 'hair' | 'nail' | 'massage-spa' | 'detox';

export function getReminderGroupForProduct(category: ProductCategory): ReminderCareGroup {
  if (category === 'hair-treatment' || category === 'hair-moisturizing') return 'hair';
  if (category === 'nail-treatment') return 'nail';
  if (category === 'massage-spa' || category === 'lymphatic-drainage') return 'massage-spa';
  if (category === 'detox') return 'detox';
  return 'skincare';
}

export function getReminderGroupForAppointment(category: AppointmentCategory): ReminderCareGroup {
  if (category === 'haircare') return 'hair';
  if (category === 'nails-brows') return 'nail';
  if (category === 'massage-spa') return 'massage-spa';
  if (category === 'detox') return 'detox';
  return 'skincare';
}

export function getDefaultReminderTimeForProduct(
  category: ProductCategory,
  prefs?: ReminderPreferences,
  timeOfDay?: RoutineTimeOfDay,
): string {
  const p = prefs ?? DEFAULT_REMINDER_PREFERENCES;
  if (timeOfDay === 'morning') return p.skincareTime;
  if (timeOfDay === 'evening') return '20:30';
  if (category === 'skincare-pm') return '21:00';
  if (category === 'hair-treatment' || category === 'hair-moisturizing') return p.hairTime;
  if (category === 'nail-treatment') return p.nailTime;
  if (category === 'massage-spa' || category === 'lymphatic-drainage') return p.massageSpaTime;
  if (category === 'detox') return p.detoxTime;
  return p.skincareTime;
}

export const CADENCE_LABELS: Record<CadenceType, string> = {
  daily: 'Every day',
  'specific-days': 'Specific days (Mon–Sun)',
  alternate: 'Every other day',
  weekly: 'Weekly',
  biweekly: 'Twice weekly',
  'as-needed': 'As needed',
};

export interface StarterProductDraft {
  name: string;
  brand: string;
  category: ProductCategory;
  timeOfDay?: RoutineTimeOfDay;
  cadence: CadenceType;
  daysOfWeek: number[];
  stepOrder: number;
  notes: string;
  isOrganic?: boolean;
  reminderEnabled?: boolean;
  reminderTime?: string;
}

export const ORGANIC_ESSENTIALS_PRESETS: Omit<StarterProductDraft, 'stepOrder'>[] = [
  {
    name: 'Organic Cold-Pressed Rosehip & Sea Buckthorn Elixir',
    brand: 'Poise & Dew Organic',
    category: 'skincare-pm',
    cadence: 'daily',
    daysOfWeek: [],
    notes: '100% cold-pressed organic botanical oil for overnight barrier glow.',
    isOrganic: true,
    reminderEnabled: true,
  },
  {
    name: 'Organic Raw Shea & Babassu Curl Moisture Butter',
    brand: 'Poise & Dew Organic',
    category: 'hair-moisturizing',
    cadence: 'alternate',
    daysOfWeek: [],
    notes: 'Unrefined organic sealing butter for curls, coils, and dry ends.',
    isOrganic: true,
    reminderEnabled: true,
  },
  {
    name: 'Organic Bentonite & Matcha Scalp & Skin Detox Clay',
    brand: 'Poise & Dew Organic',
    category: 'detox',
    cadence: 'weekly',
    daysOfWeek: [0],
    notes: 'Mix with rosewater or apple cider for a gentle weekly clarifying detox.',
    isOrganic: true,
    reminderEnabled: true,
  },
  {
    name: 'Organic Jojoba & Sweet Almond Cuticle Nail Oil',
    brand: 'Poise & Dew Organic',
    category: 'nail-treatment',
    cadence: 'daily',
    daysOfWeek: [],
    notes: 'Pure botanical oil to nourish nails and cuticles without synthetic fragrance.',
    isOrganic: true,
    reminderEnabled: true,
  },
  {
    name: 'Organic Eucalyptus & Cedar Sauna Spa Body Oil',
    brand: 'Poise & Dew Organic',
    category: 'massage-spa',
    cadence: 'weekly',
    daysOfWeek: [6],
    notes: 'Apply to damp skin after warm towel sauna or lymphatic massage.',
    isOrganic: true,
    reminderEnabled: true,
  },
  {
    name: 'Organic Aloe & Chamomile Post-Wax / Shave Soothing Balm',
    brand: 'Poise & Dew Organic',
    category: 'waxing-shaving',
    cadence: 'alternate',
    daysOfWeek: [],
    notes: 'Calms freshly waxed or shaved skin and helps prevent ingrown hairs.',
    isOrganic: true,
    reminderEnabled: true,
  },
];

export function isProductScheduledOnDate(
  product: Pick<RoutineProduct, 'cadence' | 'daysOfWeek' | 'active'>,
  dateKey: string,
): boolean {
  if (!product.active) return false;
  if (product.cadence === 'daily' || product.cadence === 'as-needed') return true;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const dow = dt.getDay();
  if (product.cadence === 'alternate') {
    return d % 2 === 1;
  }
  if (product.daysOfWeek && product.daysOfWeek.length > 0) {
    return product.daysOfWeek.includes(dow);
  }
  return dow === 0;
}

export function generatePersonalizedRoutine(input: {
  skinType: SkinType;
  hairType: HairType;
  hairPorosity: HairPorosity;
  scalpType: ScalpType;
  skinConcerns: string[];
  hairConcerns: string[];
  expectations: string[];
  routineBudget: RoutineBudget;
  ageGroup?: AgeGroup;
  medicalHistory?: string[];
  preferOrganic?: boolean;
}): {
  products: StarterProductDraft[];
  summary: string;
  appointmentCadence: string[];
} {
  const products: StarterProductDraft[] = [];
  const family = getHairFamily(input.hairType);
  const history = input.medicalHistory ?? [];
  const hasSensitiveMedical =
    input.skinType === 'sensitive' ||
    input.ageGroup === 'under-18' ||
    history.some(
      (h) =>
        h.includes('Eczema') ||
        h.includes('Rosacea') ||
        h.includes('Psoriasis') ||
        h.includes('Allergies'),
    );
  const needsDermFollowUp = history.some(
    (h) =>
      h.includes('Dermatologist') ||
      h.includes('Skin Check') ||
      h.includes('Alopecia') ||
      h.includes('Isotretinoin') ||
      h.includes('Cystic'),
  );
  const hasProtectiveStyle = input.hairConcerns.some((c) => c.includes('Protective Styles'));
  const hasChemicalDamage = input.hairConcerns.some(
    (c) => c.includes('Color') || c.includes('Relaxed') || c.includes('Heat'),
  );
  const prefersLOC = input.hairConcerns.some((c) => c.includes('LOC'));
  const prefersLCO = input.hairConcerns.some((c) => c.includes('LCO'));

  const isOrg = Boolean(input.preferOrganic);
  const brandLabel = isOrg ? 'Poise & Dew Organic' : 'Poise & Dew Apothecary';

  // 1. Morning Skincare & SPF
  products.push({
    name: isOrg
      ? 'Organic Chamomile & Oat Milky Cleanser'
      : hasSensitiveMedical ||
          input.skinType === 'dry' ||
          input.skinType === 'mature' ||
          input.ageGroup === '45-59' ||
          input.ageGroup === '60-plus'
        ? 'Milky Ceramide Hydrating Cleanser'
        : 'Balanced Amino Gel Cleanser',
    brand: brandLabel,
    category: 'skincare-am',
    cadence: 'daily',
    daysOfWeek: [],
    stepOrder: 1,
    isOrganic: isOrg,
    reminderEnabled: true,
    notes: hasSensitiveMedical
      ? 'Fragrance-free lukewarm cleanse to protect reactive skin.'
      : 'Gentle morning cleanse to preserve skin barrier.',
  });

  if (input.routineBudget !== 'express') {
    const amSerumName = isOrg
      ? 'Organic Rosehip, Aloe & Vitamin E Dew Drops'
      : hasSensitiveMedical
        ? 'Centella & Panthenol Calming Serum'
        : input.skinConcerns.includes('Hyperpigmentation & Dark Spots')
          ? '10% Vitamin C + Ferulic Brightening Drops'
          : 'Multi-Weight Hyaluronic Barrier Serum';
    products.push({
      name: amSerumName,
      brand: isOrg ? 'Poise & Dew Organic' : 'Poise & Dew Studio',
      category: 'skincare-am',
      cadence: 'daily',
      daysOfWeek: [],
      stepOrder: 2,
      isOrganic: isOrg,
      reminderEnabled: true,
      notes: 'Apply to slightly damp skin before moisturizer.',
    });
  }

  products.push({
    name:
      input.skinType === 'oily' || input.skinType === 'acne-prone'
        ? 'Weightless Oil-Free Fluid SPF 50'
        : 'Mineral Dew Broad Spectrum SPF 50',
    brand: 'Daily Shield',
    category: 'spf',
    cadence: 'daily',
    daysOfWeek: [],
    stepOrder: 3,
    notes: 'Two-finger measure every morning; reapply outdoors.',
  });

  // 2. Evening Skincare
  products.push({
    name: 'Lipid Melt Pre-Cleanse Balm',
    brand: 'Poise & Dew Apothecary',
    category: 'skincare-pm',
    cadence: 'daily',
    daysOfWeek: [],
    stepOrder: 4,
    notes: 'Dissolves daily cosmetics and SPF without stripping.',
  });

  if (input.routineBudget !== 'express') {
    const pmActive = hasSensitiveMedical
      ? 'Azelaic 10% Soothing Emulsion'
      : input.skinType === 'acne-prone' || input.skinType === 'oily'
        ? 'Salicylic 2% BHA Clarifying Tonic'
        : 'Encapsulated Retinal 0.05% Night Serum';
    products.push({
      name: pmActive,
      brand: 'Clinical Balance',
      category: 'skincare-pm',
      cadence: hasSensitiveMedical ? 'alternate' : 'biweekly',
      daysOfWeek: hasSensitiveMedical ? [] : [2, 5],
      stepOrder: 5,
      notes: hasSensitiveMedical
        ? 'Gentle soothing active; pause if prescribed topical treatments conflict.'
        : 'Scheduled active night; pair with barrier cream.',
    });
  }

  products.push({
    name:
      input.skinType === 'oily' || input.skinType === 'combination'
        ? 'Niacinamide Gel-Cream Moisturizer'
        : 'Triple-Ceramide Rich Night Cream',
    brand: 'Barrier Lab',
    category: 'skincare-pm',
    cadence: 'daily',
    daysOfWeek: [],
    stepOrder: 6,
    notes: 'Seal in evening hydration as final skincare step.',
  });

  // 3. Hair Treatments & Wash Day (Type 1A-4C inclusive)
  const washDays =
    family === 'straight' || input.scalpType === 'oily'
      ? [1, 4] // Mon & Thu
      : family === 'wavy'
        ? [0, 3] // Sun & Wed
        : [0]; // Weekly wash/steam ritual for curly/coily

  if (input.scalpType === 'flaky' || input.scalpType === 'oily') {
    products.push({
      name: 'Pre-Wash Rosemary & Salicylic Scalp Clarifier',
      brand: 'Root Ritual',
      category: 'hair-treatment',
      cadence: 'weekly',
      daysOfWeek: [0],
      stepOrder: 7,
      notes: 'Apply directly to scalp parts 10 min before cleansing.',
    });
  } else {
    products.push({
      name: 'Warm Jojoba & Camellia Scalp Massage Treatment',
      brand: 'Root Ritual',
      category: 'hair-treatment',
      cadence: 'weekly',
      daysOfWeek: [0],
      stepOrder: 7,
      notes: 'Stimulates scalp circulation and soothes dry follicles.',
    });
  }

  const maskName =
    hasChemicalDamage || input.hairPorosity === 'high'
      ? 'Bond-Repair Amino & Keratin Deep Treatment'
      : input.hairPorosity === 'low'
        ? 'Warm Steam Aloe & Rice Water Conditioning Mask'
        : family === 'coily'
          ? 'Intensive Babassu & Chebe Moisture Steam Mask'
          : family === 'straight'
            ? 'Weightless Camellia Shine & Detangling Mask'
            : 'Silk Peptide Moisture Conditioning Mask';

  products.push({
    name: maskName,
    brand: 'Texture Care',
    category: 'hair-treatment',
    cadence: washDays.length > 1 ? 'biweekly' : 'weekly',
    daysOfWeek: washDays,
    stepOrder: 8,
    notes:
      family === 'coily' || family === 'curly'
        ? 'Work in 4 sections with warm steam cap for 15 minutes; finger-detangle.'
        : 'Apply mid-lengths to ends for 3–5 minutes; rinse cool.',
  });

  // 4. Daily & Mid-Week Hair Moisturizing (Tailored to Type 1A-4C)
  if (family === 'straight' || input.hairType === '2a') {
    products.push({
      name: 'Featherlight Rosewater & Panthenol Hydration Mist',
      brand: 'Texture Care',
      category: 'hair-moisturizing',
      cadence: 'alternate',
      daysOfWeek: [],
      stepOrder: 9,
      notes: 'Mist mid-lengths and ends only so fine roots stay airy.',
    });
    products.push({
      name: 'Micro-Drop Squalane & Argan Ends Serum',
      brand: 'Poise & Dew Apothecary',
      category: 'hair-moisturizing',
      cadence: 'daily',
      daysOfWeek: [],
      stepOrder: 10,
      notes: 'Smooth 1–2 drops on dry ends before brushing or heat.',
    });
  } else if (family === 'wavy' || input.hairType === '3a' || input.hairType === '3b') {
    products.push({
      name: 'Hydrating Flaxseed & Aloe Leave-In Milk',
      brand: 'Texture Care',
      category: 'hair-moisturizing',
      cadence: 'alternate',
      daysOfWeek: [],
      stepOrder: 9,
      notes: 'Scrunch into damp sections to refresh wave/curl clumps.',
    });
    products.push({
      name: 'Jojoba & Marula Curl Sealing Oil',
      brand: 'Root Ritual',
      category: 'hair-moisturizing',
      cadence: 'biweekly',
      daysOfWeek: [2, 5],
      stepOrder: 10,
      notes: 'Scrunch out crunch and lock in moisture on ends.',
    });
  } else {
    // 3C, 4A, 4B, 4C Coily / Afro-Textured & Protective Styles
    const methodLabel = prefersLOC ? 'LOC Layer' : prefersLCO ? 'LCO Layer' : 'Daily Moisture';
    products.push({
      name: hasProtectiveStyle
        ? 'Aloe & Rosewater Protective Style Braid Mist'
        : 'Daily Distilled Water & Aloe Curl Hydrating Mist',
      brand: 'Texture Care',
      category: 'hair-moisturizing',
      cadence: 'daily',
      daysOfWeek: [],
      stepOrder: 9,
      notes: `${methodLabel} Step 1 (Liquid): Dampen strands or braids before sealing.`,
    });
    products.push({
      name:
        input.hairType === '4c' || input.hairType === '4b'
          ? 'Whipped Shea, Mango Butter & Avocado Moisture Cream'
          : 'Rich Slip Marshmallow Root Leave-In Cream',
      brand: 'Texture Care',
      category: 'hair-moisturizing',
      cadence: 'alternate',
      daysOfWeek: [],
      stepOrder: 10,
      notes: `${methodLabel}: Apply in sections from ends upward; seal with castor/jojoba oil.`,
    });
    products.push({
      name: 'Black Castor & Sweet Almond Ends & Edge Sealant',
      brand: 'Root Ritual',
      category: 'hair-moisturizing',
      cadence: 'daily',
      daysOfWeek: [],
      stepOrder: 11,
      notes: 'Lightly seal ends and hairline before satin bonnet or silk wrap.',
    });
  }

  // 5. Nail Treatment, Massage / Spa & Detox Rituals
  products.push({
    name: isOrg
      ? 'Organic Jojoba & Sweet Almond Cuticle & Nail Oil'
      : 'Jojoba & Vitamin E Cuticle & Nail Treatment Oil',
    brand: brandLabel,
    category: 'nail-treatment',
    cadence: 'alternate',
    daysOfWeek: [],
    stepOrder: 12,
    isOrganic: true,
    notes: 'Massage into nail beds and cuticles before bed to prevent splitting.',
    reminderEnabled: true,
  });

  products.push({
    name: isOrg
      ? 'Organic Eucalyptus Towel Sauna & Lymphatic Massage'
      : 'Warm Towel Sauna & Lymphatic Facial Massage',
    brand: isOrg ? 'Poise & Dew Organic' : 'Poise & Dew Sanctuary',
    category: 'massage-spa',
    cadence: 'weekly',
    daysOfWeek: [0],
    stepOrder: 13,
    isOrganic: isOrg,
    notes: 'Relax 15 minutes in warm towel steam followed by gentle neck & jaw massage.',
    reminderEnabled: true,
  });

  products.push({
    name: 'Organic Bentonite & Matcha Clarifying Detox Ritual',
    brand: 'Poise & Dew Organic',
    category: 'detox',
    cadence: 'weekly',
    daysOfWeek: [3],
    stepOrder: 14,
    isOrganic: true,
    notes: 'Mid-week gentle detox reset for pores, scalp buildup, and herbal hydration.',
    reminderEnabled: true,
  });

  // 6. Daily Cosmetics
  products.push({
    name:
      input.skinType === 'oily' || input.skinType === 'acne-prone'
        ? 'Breathable Mineral Skin Tint'
        : 'Illuminating Serum Skin Tint',
    brand: 'Atelier Color',
    category: 'daily-cosmetics',
    cadence: 'daily',
    daysOfWeek: [],
    stepOrder: 15,
    isOrganic: isOrg,
    notes: 'Non-comedogenic everyday complexion step.',
  });

  products.push({
    name: 'Peptide Conditioning Lip & Cheek Balm',
    brand: 'Atelier Color',
    category: 'daily-cosmetics',
    cadence: 'daily',
    daysOfWeek: [],
    stepOrder: 16,
    isOrganic: isOrg,
    notes: 'Apply to lips and high cheekbones for natural flush.',
  });

  const skinLabel =
    SKIN_TYPE_OPTIONS.find((s) => s.value === input.skinType)?.label ?? input.skinType;
  const hairLabel = getHairTypeLabel(input.hairType);
  const ageLabel = AGE_GROUP_OPTIONS.find((a) => a.value === input.ageGroup)?.label;
  const summary =
    `Tailored ${input.routineBudget} plan${ageLabel ? ` (${ageLabel})` : ''} for ${skinLabel} skin and ${hairLabel} (${input.hairPorosity} porosity, ${input.scalpType} scalp). Combines ${
      hasSensitiveMedical
        ? 'dermatologist-gentle fragrance-free skincare'
        : 'barrier-safe AM/PM skincare'
    }, ${
      family === 'coily'
        ? 'daily water-mist + cream/butter moisture sealing'
        : family === 'curly'
          ? 'layered curl cream & oil moisture locking'
          : 'lightweight root-safe hydration'
    }, and ${washDays.length > 1 ? 'twice-weekly' : 'weekly'} wash-day treatments.`.slice(0, 590);

  const appointmentCadence = [
    needsDermFollowUp
      ? 'Dermatology / Trichology Checkup every 3–6 months (track prescriptions & skin screenings)'
      : 'Annual Dermatology Skin & Scalp Checkup',
    input.skinType === 'acne-prone' || hasSensitiveMedical
      ? 'Gentle Barrier / Calming Facial every 4–6 weeks'
      : 'Hydrating Deep-Cleanse Facial every 6 weeks',
    family === 'coily'
      ? hasProtectiveStyle
        ? 'Protective Style Refresh, Scalp Detox & Dusting Trim every 6–8 weeks'
        : 'Hydration Steam Treatment & Trim every 8–10 weeks'
      : family === 'curly'
        ? 'Curly Shape Cut & Steam Conditioning every 10–12 weeks'
        : 'Precision Trim & Botanical Gloss Treatment every 8 weeks',
  ];

  return { products, summary, appointmentCadence };
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDemoSeedAppointments(today: Date): Omit<BeautyAppointment, 'id' | 'ownerId'>[] {
  const d1 = new Date(today.getFullYear(), today.getMonth(), Math.min(today.getDate() + 2, 28));
  const d2 = new Date(today.getFullYear(), today.getMonth(), Math.min(today.getDate() + 5, 28));
  const d3 = new Date(today.getFullYear(), today.getMonth(), Math.max(today.getDate() - 3, 1));
  return [
    {
      title: 'Barrier Restore Facial & LED',
      category: 'skincare',
      dateKey: formatDateKey(d1),
      time: '11:00',
      provider: 'Elena Vance, LE',
      location: 'Serein Skin Studio',
      price: 135,
      status: 'scheduled',
      notes: 'Pause retinal 48 hours prior to appointment.',
      reminderEnabled: true,
      reminderMinutesBefore: 60,
    },
    {
      title: 'Deep Moisture Steam, Scalp Detox & Trim',
      category: 'haircare',
      dateKey: formatDateKey(d2),
      time: '15:30',
      provider: 'Amara Cole',
      location: 'Maison Texture Atelier',
      price: 120,
      status: 'scheduled',
      notes: 'Bring current leave-in cream and sealant for porosity check.',
      reminderEnabled: true,
      reminderMinutesBefore: 60,
    },
    {
      title: 'Aromatherapy Spa Massage & Nail Cuticle Treatment',
      category: 'massage-spa',
      dateKey: formatDateKey(d3),
      time: '14:00',
      provider: 'Nadia Patel, LMT',
      location: 'Cedar Steam & Spa House',
      price: 145,
      status: 'completed',
      notes: 'Hydrate well after cedar sauna and warm stone massage.',
      reminderEnabled: true,
      reminderMinutesBefore: 60,
    },
  ];
}
