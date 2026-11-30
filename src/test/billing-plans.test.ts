import { describe, expect, it } from 'vitest';
import { creditsForCheckout } from '@/lib/billing-plans';
describe('checkout credit grants', () => {
  it('gives 20 credits per dollar for top-ups', () => expect(creditsForCheckout('credits', 10)).toEqual({ credits: 200, bucket: 'purchased' }));
  it('gives Plus 100 subscription credits', () => expect(creditsForCheckout('plus_quarterly', 1)).toEqual({ credits: 100, bucket: 'subscription' }));
  it('gives Premium no credits (unlimited)', () => expect(creditsForCheckout('premium_lifetime', 1).credits).toBe(0));
});
