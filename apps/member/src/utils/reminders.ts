import {
  formatDateKey,
  getDefaultReminderTimeForProduct,
  getReminderGroupForAppointment,
  getReminderGroupForProduct,
  isProductScheduledOnDate,
  type ReminderCareGroup,
} from '../data/careCatalog';
import {
  DEFAULT_REMINDER_PREFERENCES,
  type BeautyAppointment,
  type DailyLog,
  type ReminderPreferences,
  type RoutineProduct,
} from '../types/beauty';

export interface ActiveReminderItem {
  id: string;
  kind: 'routine' | 'appointment';
  careGroup: ReminderCareGroup;
  careLabel: string;
  title: string;
  subtitle: string;
  dateKey: string;
  triggerTime: string;
  triggerLabel: string;
  isDueNow: boolean;
  productId?: string;
  appointmentId?: string;
}

export const CARE_GROUP_LABELS: Record<ReminderCareGroup, string> = {
  skincare: 'Skin Care',
  hair: 'Hair Treatment',
  nail: 'Nail Treatment',
  'massage-spa': 'Massage & Spa',
  detox: 'Detox Ritual',
};

const SUGGESTED_STARTER_PRODUCT_NAMES = new Set([
  'organic cold-pressed rosehip & sea buckthorn elixir',
  'organic raw shea & babassu curl moisture butter',
  'organic bentonite & matcha scalp & skin detox clay',
  'organic jojoba & sweet almond cuticle nail oil',
  'organic eucalyptus & cedar sauna spa body oil',
  'organic aloe & chamomile post-wax / shave soothing balm',
  'organic chamomile & oat milky cleanser',
  'milky ceramide hydrating cleanser',
  'balanced amino gel cleanser',
  'organic rosehip, aloe & vitamin e dew drops',
  'centella & panthenol calming serum',
  '10% vitamin c + ferulic brightening drops',
  'multi-weight hyaluronic barrier serum',
  'weightless oil-free fluid spf 50',
  'mineral dew broad spectrum spf 50',
  'lipid melt pre-cleanse balm',
  'azelaic 10% soothing emulsion',
  'salicylic 2% bha clarifying tonic',
  'encapsulated retinal 0.05% night serum',
  'niacinamide gel-cream moisturizer',
  'triple-ceramide rich night cream',
  'pre-wash rosemary & salicylic scalp clarifier',
  'warm jojoba & camellia scalp massage treatment',
  'bond-repair amino & keratin deep treatment',
  'warm steam aloe & rice water conditioning mask',
  'intensive babassu & chebe moisture steam mask',
  'weightless camellia shine & detangling mask',
  'silk peptide moisture conditioning mask',
  'featherlight rosewater & panthenol hydration mist',
  'micro-drop squalane & argan ends serum',
  'hydrating flaxseed & aloe leave-in milk',
  'jojoba & marula curl sealing oil',
  'aloe & rosewater protective style braid mist',
  'daily distilled water & aloe curl hydrating mist',
  'whipped shea, mango butter & avocado moisture cream',
  'rich slip marshmallow root leave-in cream',
  'black castor & sweet almond ends & edge sealant',
  'organic jojoba & sweet almond cuticle & nail oil',
  'jojoba & vitamin e cuticle & nail treatment oil',
  'organic eucalyptus towel sauna & lymphatic massage',
  'warm towel sauna & lymphatic facial massage',
  'organic bentonite & matcha clarifying detox ritual',
  'breathable mineral skin tint',
  'illuminating serum skin tint',
  'peptide conditioning lip & cheek balm',
  // Legacy quick-fill templates from Routines
  'morning gentle cleanser',
  'exfoliating acid (glycolic / bha)',
  'night barrier repair cream',
  'waxing / shaving + soothing balm',
  'wash day shampoo & detangle',
  'deep conditioning steam mask',
  'daily leave-in moisture & seal',
  'warm scalp oil massage',
  'cuticle oil massage',
  'nail strengthener coat & shape',
  'overnight hand & nail cream',
  'weekend lymphatic drainage',
  'warm towel steam & facial massage',
  'clarifying clay detox mask',
]);

const ESSENTIAL_OIL_PATTERN =
  /\b(essential\s*oils?|jojoba|rosehip|sea buckthorn|eucalyptus|camellia|castor oil|sweet almond|marula|argan|tea tree|lavender oil|peppermint oil|rosemary oil|cuticle.*oil|scalp.*oil|body oil|sealing oil|facial oil|sauna.*oil)\b/i;

export function isSuggestedOrEssentialOilProduct(product: RoutineProduct): boolean {
  if (
    /^demo_prod_\d+$/.test(product.id) ||
    product.id.startsWith('demo_starter_') ||
    product.id.startsWith('starter_')
  ) {
    return true;
  }

  if (product.isOrganic) {
    return true;
  }

  const normalizedName = product.name.trim().toLowerCase();
  if (SUGGESTED_STARTER_PRODUCT_NAMES.has(normalizedName)) {
    return true;
  }

  const isUserCustomEntry =
    product.id.startsWith('prod_') || product.id.startsWith('user_demo_prod_');
  if (!isUserCustomEntry) {
    const combinedText = `${product.name} ${product.brand} ${product.notes}`;
    if (ESSENTIAL_OIL_PATTERN.test(combinedText)) {
      return true;
    }
  }

  return false;
}

export function filterCustomReminderProducts(products: RoutineProduct[]): RoutineProduct[] {
  return products.filter((p) => !isSuggestedOrEssentialOilProduct(p));
}

function parseDateTime(dateKey: string, time: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

function formatLeadTimeLabel(minutes: number): string {
  if (minutes === 0) return 'At visit start time';
  if (minutes === 1440) return '1 day before visit';
  if (minutes >= 60) {
    const hrs = Math.round(minutes / 60);
    return `${hrs} hr${hrs > 1 ? 's' : ''} before visit`;
  }
  return `${minutes} min before visit`;
}

export function computeActiveReminders(input: {
  products: RoutineProduct[];
  appointments: BeautyAppointment[];
  dailyLogs: Record<string, DailyLog>;
  preferences?: ReminderPreferences;
  now?: Date;
}): ActiveReminderItem[] {
  const now = input.now ?? new Date();
  const prefs = input.preferences ?? DEFAULT_REMINDER_PREFERENCES;
  const todayKey = formatDateKey(now);
  const completedToday = new Set(input.dailyLogs[todayKey]?.completedProductIds ?? []);
  const items: ActiveReminderItem[] = [];

  // 1. Today's active, uncompleted routines with reminders enabled
  for (const product of input.products) {
    if (!product.active) continue;
    if (product.reminderEnabled === false) continue;
    if (!isProductScheduledOnDate(product, todayKey)) continue;
    if (completedToday.has(product.id)) continue;

    const careGroup = getReminderGroupForProduct(product.category);
    const triggerTime =
      product.reminderTime && /^\d{2}:\d{2}$/.test(product.reminderTime)
        ? product.reminderTime
        : getDefaultReminderTimeForProduct(product.category, prefs, product.timeOfDay);

    const triggerDt = parseDateTime(todayKey, triggerTime);
    const isDueNow = prefs.enabled && now.getTime() >= triggerDt.getTime();

    items.push({
      id: `routine:${todayKey}:${product.id}`,
      kind: 'routine',
      careGroup,
      careLabel: CARE_GROUP_LABELS[careGroup],
      title: product.name,
      subtitle: product.brand
        ? `${product.brand} · Daily routine reminder`
        : 'Scheduled routine step',
      dateKey: todayKey,
      triggerTime,
      triggerLabel: `Today at ${triggerTime}`,
      isDueNow,
      productId: product.id,
    });
  }

  // 2. Scheduled upcoming appointments within the next 14 days
  const horizonMs = 14 * 24 * 60 * 60 * 1000;
  for (const appt of input.appointments) {
    if (appt.status !== 'scheduled') continue;
    if (appt.reminderEnabled === false) continue;

    const apptDt = parseDateTime(appt.dateKey, appt.time);
    const diffFromNow = apptDt.getTime() - now.getTime();
    if (diffFromNow < -60 * 60 * 1000 || diffFromNow > horizonMs) continue;

    const leadMinutes = appt.reminderMinutesBefore ?? prefs.appointmentLeadMinutes;
    const triggerDt = new Date(apptDt.getTime() - leadMinutes * 60_000);
    const isDueNow = prefs.enabled && now.getTime() >= triggerDt.getTime();
    const careGroup = getReminderGroupForAppointment(appt.category);

    items.push({
      id: `appt:${appt.id}`,
      kind: 'appointment',
      careGroup,
      careLabel: CARE_GROUP_LABELS[careGroup],
      title: appt.title,
      subtitle: [appt.provider, appt.location].filter(Boolean).join(' · ') || 'Scheduled visit',
      dateKey: appt.dateKey,
      triggerTime: appt.time,
      triggerLabel: `${appt.dateKey} at ${appt.time} (${formatLeadTimeLabel(leadMinutes)})`,
      isDueNow,
      appointmentId: appt.id,
    });
  }

  items.sort((a, b) => {
    if (a.isDueNow !== b.isDueNow) return a.isDueNow ? -1 : 1;
    if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
    return a.triggerTime.localeCompare(b.triggerTime);
  });

  return items;
}
