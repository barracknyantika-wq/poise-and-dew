import { describe, expect, it } from 'vitest';
import { MAX_RECOMMENDED, recommendedProducts } from './recommended';

const AMARA = {
  skinType: 'combination',
  hairType: '4c',
  hairPorosity: 'high',
  nailType: 'enhanced',
};

describe('recommendedProducts', () => {
  it('turns the first two For you picks into product cards', () => {
    const r = recommendedProducts(AMARA);
    expect(r).toHaveLength(MAX_RECOMMENDED);
    expect(r[0]).toMatchObject({
      id: 'hair-deep-moisture-mask',
      name: 'Deep moisture mask',
      reason: 'For thirsty, coily hair',
      image: 'cream',
    });
    expect(r[1]).toMatchObject({
      id: 'skin-gel-spf',
      name: 'Gel SPF 30+',
      reason: 'For combination skin',
      image: 'serum',
    });
    expect(r[0]?.card.step.part).toBe('weekly');
  });

  it('leaves out what she already added, and moves the next one up', () => {
    const r = recommendedProducts(AMARA, [{ suggestionId: 'hair-deep-moisture-mask' }]);
    expect(r.map((p) => p.id)).toEqual(['skin-gel-spf', 'nails-gel-care']);
    expect(r[1]?.reason).toBe('For gel or acrylic nails');
  });

  it('has nothing to suggest without answers', () => {
    expect(recommendedProducts(null)).toEqual([]);
    expect(recommendedProducts({})).toEqual([]);
  });

  it.each(['dry', 'normal', 'combination', 'oily', 'sensitive', 'mature'])(
    'names her %s skin in the reason',
    (skinType) => {
      const [p] = recommendedProducts({ skinType });
      expect(p?.reason).toBe(`For ${skinType} skin`);
      expect(['serum', 'cream', 'petals']).toContain(p?.image);
    },
  );
});
