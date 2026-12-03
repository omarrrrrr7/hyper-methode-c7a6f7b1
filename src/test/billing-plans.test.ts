import { describe, expect, it } from 'vitest';
import { CREDIT_PACKS, POLAR_PLANS, exportCreditCost, weekStart, EXPORT_LIMITS } from '@/lib/plans';

describe('plan config', () => {
  it('every credit pack costs at least $5 and gives 20 credits per $1', () => {
    for (const id of CREDIT_PACKS) {
      const dollars = Number(POLAR_PLANS[id].price.replace('$', ''));
      expect(dollars).toBeGreaterThanOrEqual(5);
      expect(POLAR_PLANS[id].credits).toBe(dollars * 20);
    }
  });
  it('subscriptions grant no credits at checkout (Plus credits come weekly)', () => {
    expect(POLAR_PLANS.plus_monthly.credits).toBe(0);
    expect(POLAR_PLANS.premium_lifetime.credits).toBe(0);
  });
  it('uses one Monday key for the whole UTC week', () => {
    expect(weekStart(new Date('2026-12-03T01:00:00Z'))).toBe('2026-11-30');
    expect(weekStart(new Date('2026-12-06T23:59:59Z'))).toBe('2026-11-30');
    expect(weekStart(new Date('2026-12-07T00:00:00Z'))).toBe('2026-12-07');
  });
  it('charges 6 credits for an HD export and 12 at 60 fps', () => {
    expect(exportCreditCost(30)).toBe(6);
    expect(exportCreditCost(60)).toBe(12);
  });
  it('limits browser input to 200 MB and 60 seconds', () => {
    expect(EXPORT_LIMITS.maxInputBytes).toBe(200 * 1024 * 1024);
    expect(EXPORT_LIMITS.maxInputSeconds).toBe(60);
  });
});
