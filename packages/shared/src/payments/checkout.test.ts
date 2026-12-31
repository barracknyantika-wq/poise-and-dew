import { describe, expect, it } from 'vitest';
import { createCheckout, normaliseKenyanPhone } from './checkout';

describe('normaliseKenyanPhone', () => {
  it.each([
    ['0712345678', '254712345678'],
    ['0712 345 678', '254712345678'],
    ['0712-345-678', '254712345678'],
    ['712345678', '254712345678'],
    ['+254712345678', '254712345678'],
    ['+254 712 345 678', '254712345678'],
    ['254712345678', '254712345678'],
    ['0110123456', '254110123456'],
    ['+254110123456', '254110123456'],
    ['110123456', '254110123456'],
  ])('%s becomes %s', (input, expected) => {
    expect(normaliseKenyanPhone(input)).toBe(expected);
  });

  it.each([
    '',
    '07123',
    '07123456789',
    '0212345678',
    '+255712345678',
    '+1 712 345 678',
    '0712abc678',
    '25471234567',
    '++254712345678',
  ])('refuses %j', (input) => {
    expect(normaliseKenyanPhone(input)).toBeNull();
  });
});

describe('createCheckout (stub until Phase 4)', () => {
  it('answers not available and charges nothing', async () => {
    await expect(
      createCheckout({ plan: 'member', channel: 'mpesa', phone: '254712345678' }),
    ).resolves.toEqual({ ok: false, reason: 'not_available' });
    await expect(createCheckout({ plan: 'pro', channel: 'card' })).resolves.toEqual({
      ok: false,
      reason: 'not_available',
    });
  });
});
