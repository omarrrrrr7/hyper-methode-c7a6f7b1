import { describe, expect, it } from 'vitest';
import { checkoutPlanForPrice, creditsForCheckout, plusWeekStart } from '@/lib/billing-plans';
describe('checkout credit grants', () => {
  it('gives 20 credits per dollar for top-ups', () => expect(creditsForCheckout('credits', 10)).toEqual({ credits: 200, bucket: 'purchased' }));
  it('gives Plus 100 subscription credits', () => expect(creditsForCheckout('plus_quarterly', 1)).toEqual({ credits: 100, bucket: 'subscription' }));
  it('gives Premium no credits (unlimited)', () => expect(creditsForCheckout('premium_lifetime', 1).credits).toBe(0));
  it('uses the same Monday key throughout one UTC week', () => {
    expect(plusWeekStart(new Date('2026-12-01T01:00:00Z'))).toBe('2026-11-30');
    expect(plusWeekStart(new Date('2026-12-06T23:59:59Z'))).toBe('2026-11-30');
  });
  it('starts a new weekly grant key on Monday', () => expect(plusWeekStart(new Date('2026-12-07T00:00:00Z'))).toBe('2026-12-07'));
  it('recognizes the exact Plus price for webhook renewal grants', () => expect(checkoutPlanForPrice('price_1UhIKMBDxaHZ1twh3VOuBj9i')).toBe('plus_monthly'));
});
