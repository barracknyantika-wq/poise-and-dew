// "Today's insights" and "Recommended for you" from her real planner (task 1.13). Rules, not AI:
// pure functions with no I/O. Content (tips, products, rebooking intervals) comes from tables
// Paula can edit later; this file only ranks and rotates it.
//
// Insights: due visit (100) > broken streak (80) > most skipped step (60) > a tip (40), top 3.
// Facts that are still true stay from day to day (their wording varies by date); tips and
// products never repeat on two days in a row.
import { addDays, daysBetween, isDueOn } from '../planner/days';
import { streakDays } from '../planner/streak';
import type {
  CatalogueProduct,
  Completion,
  ProductCategory,
  RebookingInterval,
  Step,
  Tip,
  Visit,
} from '../planner/types';
import { hairFamily, type SurveyAnswers } from './forYou';

// ---- Helpers ------------------------------------------------------------------------------

/** FNV-1a, 32 bit: a small stable hash for daily rotation. */
export function stableHash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const pick = <T>(options: readonly T[], seed: string): T =>
  options[stableHash(seed) % options.length]!;

const dayNumber = (key: string) => daysBetween('2000-01-01', key);

export type ServiceKind = 'hair' | 'nails' | 'skin' | 'brows' | 'other';

const KIND_PATTERNS: [ServiceKind, RegExp][] = [
  ['nails', /\b(nails?|gel|acrylics?|mani(cure)?|pedi(cure)?|polish|french tips?)\b/i],
  ['brows', /\b(brows?|lash(es)?|threading|tint)\b/i],
  ['skin', /\b(facial|hydrafacial|skin|peel|derma\w*|extractions?|microneedling)\b/i],
  [
    'hair',
    /\b(hair|braids?|silk press|press|weave|wig|locs?|twists?|cornrows?|trim|relaxer|colou?r|blow ?dry|wash|retwist|knotless)\b/i,
  ],
];

/** Which kind of service a visit is, from its name ("Silk press" is hair, "Gel refill" nails). */
export function serviceKind(service: string): ServiceKind {
  for (const [kind, re] of KIND_PATTERNS) if (re.test(service)) return kind;
  return 'other';
}

// ---- Facts from her planner ---------------------------------------------------------------

export interface DueVisit {
  kind: ServiceKind;
  /** The service name of her last visit of that kind. */
  service: string;
  /** YYYY-MM-DD of that visit. */
  lastDate: string;
  /** Days until the usual interval ends (0 = today, negative = overdue). */
  daysLeft: number;
}

/** A rebooking card shows from this many days before the usual interval ends. */
export const REBOOK_NOTICE = 3;

/**
 * Kinds whose usual interval is nearly up: her last kept visit of that kind (completed, or a
 * scheduled visit now in the past) plus the interval is within 3 days, and nothing of that kind
 * is booked ahead.
 */
export function dueVisits(
  visits: Visit[],
  intervals: RebookingInterval[],
  today: string,
  dateOf: (iso: string) => string,
): DueVisit[] {
  const out: DueVisit[] = [];
  for (const interval of intervals) {
    const kind = interval.serviceType as ServiceKind;
    const ofKind = visits.filter(
      (v) => v.status !== 'cancelled' && serviceKind(v.service) === kind,
    );
    if (ofKind.some((v) => v.status === 'scheduled' && dateOf(v.startsAt) >= today)) continue;
    const last = ofKind
      .filter((v) => dateOf(v.startsAt) < today)
      .sort((a, b) => b.startsAt.localeCompare(a.startsAt))[0];
    if (!last) continue;
    const lastDate = dateOf(last.startsAt);
    const daysLeft = interval.intervalDays - daysBetween(lastDate, today);
    if (daysLeft <= REBOOK_NOTICE) out.push({ kind, service: last.service, lastDate, daysLeft });
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft);
}

export interface SkippedStep {
  stepId: string;
  name: string;
  /** Days in the last 7 (before today) it was due and not ticked. */
  count: number;
}

export interface PlannerFacts {
  streak: number;
  /** Length of the streak that ended yesterday, 0 when none broke. */
  brokenStreak: number;
  /** Most skipped first, only steps skipped at least twice. */
  skipped: SkippedStep[];
}

/** Streak, a streak that broke yesterday, and the steps skipped most in the last 7 days. */
export function plannerFacts(
  steps: Step[],
  completions: Completion[],
  today: string,
): PlannerFacts {
  const done = new Set(completions.map((c) => `${c.stepId}|${c.date}`));
  const dayOf = (key: string) =>
    steps.filter((s) => isDueOn(s, key)).map((s) => ({ done: done.has(`${s.id}|${key}`) }));
  const byDate = new Map<string, { done: boolean }[]>();
  for (let i = 0; i < 60; i++) {
    const key = addDays(today, -i);
    byDate.set(key, dayOf(key));
  }
  const streak = streakDays(byDate, today);
  const yesterday = addDays(today, -1);
  const y = byDate.get(yesterday) ?? [];
  const before =
    y.length > 0 && !y.every((s) => s.done) ? streakDays(byDate, addDays(today, -2)) : 0;
  const brokenStreak = before >= 2 ? before : 0;

  const counts = new Map<string, number>();
  for (let i = 1; i <= 7; i++) {
    const key = addDays(today, -i);
    for (const s of steps) {
      if (isDueOn(s, key) && !done.has(`${s.id}|${key}`))
        counts.set(s.id, (counts.get(s.id) ?? 0) + 1);
    }
  }
  const skipped = steps
    .map((s) => ({ stepId: s.id, name: s.name, count: counts.get(s.id) ?? 0 }))
    .filter((s) => s.count >= 2)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return { streak, brokenStreak, skipped };
}

// ---- Insights -----------------------------------------------------------------------------

export type DailyInsightKind = 'rebook' | 'streak' | 'skipped' | 'tip';

export interface DailyInsight {
  /** Stable for the day; what "Not for me" writes to dismissed_items. */
  id: string;
  kind: DailyInsightKind;
  tone: 'sage' | 'rose' | 'gold';
  title: string;
  detail: string;
  priority: number;
  /** Set for tips: the tip row it came from. */
  tipId?: string;
}

export const MAX_INSIGHTS = 3;

export interface DailyInsightInput {
  today: string;
  facts: PlannerFacts;
  due: DueVisit[];
  survey: SurveyAnswers | null | undefined;
  /** Tips she may read (RLS already filters by plan and active). */
  tips: Tip[];
  /** dismissed_items ids of type insight. */
  dismissed: ReadonlySet<string>;
  /** The tip shown yesterday, never shown again today. */
  yesterdayTipId?: string | null;
}

/** A noun for each kind, so every title reads well ("Book your nail visit soon"). */
const KIND_LABEL: Record<ServiceKind, string> = {
  hair: 'hair visit',
  nails: 'nail visit',
  skin: 'facial',
  brows: 'brow visit',
  other: 'visit',
};

function shortDate(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

function whenLeft(days: number): string {
  if (days > 1) return `Due in ${days} days`;
  if (days === 1) return 'Due tomorrow';
  if (days === 0) return 'Due today';
  return 'Overdue';
}

/** The tip categories that fit her answers; routine and general always fit. */
function tipCategories(survey: SurveyAnswers | null | undefined): Set<Tip['category']> {
  const out = new Set<Tip['category']>(['routine', 'general']);
  if (survey?.skinType) out.add('skin');
  if (survey?.hairType) out.add('hair');
  if (survey?.nailType) out.add('nails');
  return out;
}

/** Today's tip: rotates through the tips that fit her, never yesterday's, never a dismissed one. */
export function dailyTip(
  tips: Tip[],
  survey: SurveyAnswers | null | undefined,
  today: string,
  dismissed: ReadonlySet<string>,
  yesterdayTipId?: string | null,
): Tip | null {
  const fits = tipCategories(survey);
  const wantsRoutine = survey?.goals?.some((g) => g === 'consistency' || g === 'regimen');
  const pool = tips
    .filter((t) => fits.has(t.category) && !dismissed.has(`tip:${t.id}`))
    // Her areas first when she answered them; a routine goal adds routine tips to the front.
    .sort((a, b) => a.id.localeCompare(b.id));
  const preferred = pool.filter(
    (t) => (t.category !== 'general' && t.category !== 'routine') || wantsRoutine,
  );
  const list = preferred.length >= 2 ? preferred : pool;
  if (list.length === 0) return null;
  const start = dayNumber(today) % list.length;
  for (let i = 0; i < list.length; i++) {
    const tip = list[(start + i) % list.length]!;
    if (tip.id !== yesterdayTipId) return tip;
  }
  return null;
}

/** Up to 3 insights for today, most relevant first. */
export function dailyInsights(input: DailyInsightInput): DailyInsight[] {
  const { today, facts, dismissed } = input;
  const out: DailyInsight[] = [];

  const due = input.due[0];
  if (due) {
    const label = KIND_LABEL[due.kind];
    out.push({
      id: `rebook:${due.kind}:${today}`,
      kind: 'rebook',
      tone: 'gold',
      priority: 100,
      title: pick(
        [`Time to rebook your ${label}`, `Book your ${label} soon`, `Plan your next ${label}`],
        today,
      ),
      detail: `${whenLeft(due.daysLeft)}. Last visit ${shortDate(due.lastDate)}`,
    });
  }

  if (facts.brokenStreak > 0) {
    out.push({
      id: `streak:${today}`,
      kind: 'streak',
      tone: 'rose',
      priority: 80,
      title: pick(['Start a fresh streak today', 'Pick up where you left off'], today),
      detail: `You had a ${facts.brokenStreak} day streak. One full day starts a new one.`,
    });
  }

  const skipped = facts.skipped[0];
  if (skipped) {
    out.push({
      id: `skipped:${skipped.stepId}:${today}`,
      kind: 'skipped',
      tone: 'rose',
      priority: 60,
      title: pick(
        [`${skipped.name} was skipped lately`, `Make room for ${skipped.name.toLowerCase()}`],
        today,
      ),
      detail: `Missed ${skipped.count} of the last 7 days`,
    });
  }

  const tip = dailyTip(input.tips, input.survey, today, dismissed, input.yesterdayTipId);
  if (tip) {
    out.push({
      id: `tip:${tip.id}`,
      kind: 'tip',
      tone: 'sage',
      priority: 40,
      title: tip.title,
      detail: tip.body,
      tipId: tip.id,
    });
  }

  return out
    .filter((i) => !dismissed.has(i.id))
    .sort((a, b) => b.priority - a.priority)
    .slice(0, MAX_INSIGHTS);
}

// ---- Products -----------------------------------------------------------------------------

export type DailyProductImage = 'serum' | 'cream' | 'petals';

export interface DailyProduct {
  id: string;
  name: string;
  /** One short line: who it is for, from her answers. */
  reason: string;
  image: DailyProductImage;
  category: ProductCategory;
  /** The routine step the plus button adds. */
  step: {
    name: string;
    detail: string;
    part: 'morning' | 'evening';
    area: 'skin' | 'hair' | 'nails' | 'other';
  };
}

export const MAX_PRODUCTS = 2;

export interface DailyProductInput {
  memberId: string;
  today: string;
  survey: SurveyAnswers | null | undefined;
  catalogue: CatalogueProduct[];
  /** Catalogue ids she dismissed. */
  dismissed: ReadonlySet<string>;
  /** Catalogue ids she already saved. */
  saved: ReadonlySet<string>;
  /** Catalogue ids shown yesterday. */
  yesterdayIds?: readonly string[];
}

/** How well a product fits her answers; 0 means it does not fit. */
function fit(p: CatalogueProduct, survey: SurveyAnswers): number {
  let score = 0;
  if (p.category === 'skin' && survey.skinType) {
    if (p.skinTypes.length === 0) score = 1;
    else if (p.skinTypes.includes(survey.skinType)) score = 3;
  } else if (p.category === 'hair' && survey.hairType) {
    const family = hairFamily(survey.hairType);
    if (p.hairTypes.length === 0) score = 1;
    else if (family && p.hairTypes.includes(family)) score = 3;
  } else if (p.category === 'nails' && survey.nailType) {
    score = 2;
  } else if (p.category === 'body') {
    score = 1;
  }
  if (score > 0 && survey.goals?.some((g) => p.goals.includes(g))) score += 1;
  return score;
}

const SKIN: Record<string, string> = {
  dry: 'dry',
  normal: 'normal',
  combination: 'combination',
  oily: 'oily',
  sensitive: 'sensitive',
  mature: 'mature',
  'acne-prone': 'acne-prone',
};

function reasonFor(p: CatalogueProduct, survey: SurveyAnswers): string {
  if (p.category === 'skin')
    return survey.skinType ? `For ${SKIN[survey.skinType] ?? 'your'} skin` : 'For your skin';
  if (p.category === 'hair') {
    const family = hairFamily(survey.hairType);
    return family ? `For ${family} hair` : 'For your hair';
  }
  if (p.category === 'nails') return 'For your nails';
  return 'For a little me time';
}

const image = (path: string | null): DailyProductImage =>
  path === 'cream' || path === 'serum' || path === 'petals' ? path : 'petals';

/**
 * Two products for today: fitted to her answers, in an order seeded by her id and the date, never
 * one she dismissed or saved, and none of yesterday's unless too few are left.
 */
export function dailyProducts(input: DailyProductInput): DailyProduct[] {
  const { survey } = input;
  if (!survey) return [];
  const yesterday = new Set(input.yesterdayIds ?? []);
  const eligible = input.catalogue
    .filter((p) => !input.dismissed.has(p.id) && !input.saved.has(p.id))
    .map((p) => ({ p, score: fit(p, survey) }))
    .filter((x) => x.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        stableHash(`${input.memberId}|${input.today}|${a.p.id}`) -
          stableHash(`${input.memberId}|${input.today}|${b.p.id}`),
    )
    .map((x) => x.p);
  // Rotate within the best fits so the same member sees a different pair each day.
  const fresh = eligible.filter((p) => !yesterday.has(p.id));
  const chosen = [...fresh, ...eligible.filter((p) => yesterday.has(p.id))].slice(0, MAX_PRODUCTS);
  return chosen.map((p) => ({
    id: p.id,
    name: p.name,
    reason: reasonFor(p, survey),
    image: image(p.imagePath),
    category: p.category,
    step: {
      name: p.name,
      detail: 'From Recommended',
      part: p.category === 'skin' && image(p.imagePath) === 'cream' ? 'evening' : 'morning',
      area: p.category === 'body' ? 'other' : p.category,
    },
  }));
}
