import { describe, expect, it } from 'vitest';
import { forYouCards, hairFamily, MAX_FOR_YOU_CARDS, type SurveyAnswers } from './forYou';

// The prototype's option keys (survey_answers), as read by the engine.
const SKIN = ['dry', 'oily', 'combination', 'sensitive', 'normal', 'acne-prone', 'mature'];
const HAIR = [
  '1a',
  '1b',
  '1c',
  '2a',
  '2b',
  '2c',
  '3a',
  '3b',
  '3c',
  '4a',
  '4b',
  '4c',
  '1a-1c-straight',
  '2a-2c-wavy',
  '3a-3c-curly',
  '4a-4c-coily',
];
const POROSITY = ['low', 'medium', 'high'];
const NAILS = ['strong', 'soft', 'brittle', 'ridged', 'enhanced'];

const AMARA: SurveyAnswers = {
  skinType: 'combination',
  hairType: '4c',
  hairPorosity: 'high',
  nailType: 'enhanced',
};

describe('For you cards', () => {
  it('gives no cards without survey answers', () => {
    expect(forYouCards(null)).toEqual([]);
    expect(forYouCards({})).toEqual([]);
  });

  it.each(SKIN)('skin "%s" gives one skin card with a reason from her answer', (skinType) => {
    const [card] = forYouCards({ skinType });
    expect(card?.area).toBe('skin');
    expect(card?.tag).toBe('For your skin');
    expect(card?.reason).toContain(skinType === 'normal' ? 'balanced' : skinType.split('-')[0]!);
  });

  it.each(HAIR)('hair "%s" gives one hair card naming her pattern', (hairType) => {
    const [card] = forYouCards({ hairType });
    expect(card?.area).toBe('hair');
    expect(card?.reason).toContain(hairFamily(hairType)!);
  });

  it.each(POROSITY)('porosity "%s" shapes the hair reason', (hairPorosity) => {
    const [card] = forYouCards({ hairType: '4c', hairPorosity });
    const expected = { low: 'slow to absorb', medium: 'coily.', high: 'loses moisture' }[
      hairPorosity as 'low' | 'medium' | 'high'
    ];
    expect(card?.reason).toContain(expected);
  });

  it.each(NAILS)('nails "%s" gives a nails card, except strong nails', (nailType) => {
    const cards = forYouCards({ nailType });
    if (nailType === 'strong') expect(cards).toEqual([]);
    else expect(cards[0]?.area).toBe('nails');
  });

  it('ignores answers it does not know', () => {
    expect(forYouCards({ skinType: 'glass', hairType: 'x', nailType: 'chrome' })).toEqual([]);
  });

  it('orders hair, skin, nails and stops at three', () => {
    const cards = forYouCards(AMARA);
    expect(cards.map((c) => c.area)).toEqual(['hair', 'skin', 'nails']);
    expect(cards.length).toBeLessThanOrEqual(MAX_FOR_YOU_CARDS);
  });

  it('matches the design for coily, high porosity hair and combination skin', () => {
    const [hair, skin] = forYouCards(AMARA);
    expect(hair).toMatchObject({
      title: 'Sunday deep moisture mask',
      minutes: 20,
      frequency: 'weekly',
      actionLabel: 'Add to Sunday routine',
      step: { name: 'Deep moisture mask', detail: 'Sundays', part: 'weekly' },
    });
    expect(hair?.reason).toBe('Because you told us your hair is coily and loses moisture quickly.');
    expect(skin).toMatchObject({
      title: 'SPF before you step out',
      minutes: 1,
      frequency: 'daily',
      actionLabel: 'Add to morning routine',
      step: { part: 'morning' },
    });
  });

  it('leaves out a suggestion she already added', () => {
    const first = forYouCards(AMARA);
    const after = forYouCards(AMARA, [{ suggestionId: first[0]!.id }, { suggestionId: null }]);
    expect(after.map((c) => c.id)).toEqual(first.slice(1).map((c) => c.id));
  });

  it('is stable: the same answers always give the same cards', () => {
    expect(forYouCards(AMARA)).toEqual(forYouCards({ ...AMARA }));
  });
});
