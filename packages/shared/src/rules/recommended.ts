// "Recommended for you" on Today (task 1.7). The For you engine (task 1.6) picks what suits her
// survey answers; this turns the first two picks into product cards: a short name, one line
// on who it is for, a local placeholder photo, and the routine step the plus button adds.
// The For you row is gone from Today: this is the same engine, merged into one section.
import {
  forYouCards,
  hairFamily,
  type ExistingStep,
  type ForYouCard,
  type SurveyAnswers,
} from './forYou';

/** Local placeholder photos until the admin app can upload product photos. */
export type ProductImage = 'serum' | 'cream' | 'petals';

export interface RecommendedProduct {
  id: string;
  name: string;
  /** One short line: who it is for, from her own answers. */
  reason: string;
  image: ProductImage;
  /** The For you card behind it (its step is what the plus button adds). */
  card: ForYouCard;
}

export const MAX_RECOMMENDED = 2;

const SKIN_LABEL: Record<string, string> = {
  dry: 'dry',
  normal: 'normal',
  combination: 'combination',
  oily: 'oily',
  sensitive: 'sensitive',
  mature: 'mature',
};

const NAIL_LABEL: Record<string, string> = {
  soft: 'soft',
  brittle: 'brittle',
  ridged: 'ridged',
  enhanced: 'gel or acrylic',
};

function shortReason(card: ForYouCard, answers: SurveyAnswers): string {
  if (card.area === 'hair') {
    const family = hairFamily(answers.hairType);
    const thirsty = answers.hairPorosity === 'high' ? 'thirsty, ' : '';
    return family ? `For ${thirsty}${family} hair` : 'For your hair';
  }
  if (card.area === 'skin') {
    const label = answers.skinType ? SKIN_LABEL[answers.skinType] : undefined;
    return label ? `For ${label} skin` : 'For your skin';
  }
  const label = answers.nailType ? NAIL_LABEL[answers.nailType] : undefined;
  return label ? `For ${label} nails` : 'For your nails';
}

/** Jars and creams show the jar, bottles (serum, SPF, oil, cleanser) the dropper bottle. */
function imageFor(card: ForYouCard): ProductImage {
  const name = card.step.name.toLowerCase();
  if (/(mask|cream|balm|butter)/.test(name)) return 'cream';
  if (/(serum|spf|oil|cleanse)/.test(name)) return 'serum';
  return 'petals';
}

/** Up to two product cards from her survey answers; ones she already added are left out. */
export function recommendedProducts(
  answers: SurveyAnswers | null | undefined,
  existing: ExistingStep[] = [],
): RecommendedProduct[] {
  if (!answers) return [];
  return forYouCards(answers, existing)
    .slice(0, MAX_RECOMMENDED)
    .map((card) => ({
      id: card.id,
      name: card.step.name,
      reason: shortReason(card, answers),
      image: imageFor(card),
      card,
    }));
}
