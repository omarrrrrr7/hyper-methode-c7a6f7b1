// Client-safe catalog: which Stripe price each pricing option uses.
export const CHECKOUT_PLANS = {
  premium_monthly: { price: 'price_1UhIKJBDxaHZ1twhVANCpBjt', mode: 'subscription', tier: 'premium' },
  premium_quarterly: { price: 'price_1UhIKaBDxaHZ1twhNc4AEsk2', mode: 'subscription', tier: 'premium' },
  premium_lifetime: { price: 'price_1UhIKfBDxaHZ1twhE01er8G9', mode: 'payment', tier: 'premium' },
  plus_monthly: { price: 'price_1UhIKMBDxaHZ1twh3VOuBj9i', mode: 'subscription', tier: 'plus' },
  plus_quarterly: { price: 'price_1UhIKeBDxaHZ1twhriAzarmr', mode: 'subscription', tier: 'plus' },
  credits: { price: 'price_1UhIKNBDxaHZ1twhBZq4GahO', mode: 'payment', tier: 'credits' },
} as const;
export type CheckoutPlan = keyof typeof CHECKOUT_PLANS;
export const PREMIUM_PRODUCT = 'prod_Vijntng9SEvf5w';
export const PLUS_PRODUCT = 'prod_Vijn69RWvkcLnE';
export const CREDITS_PER_DOLLAR = 20;
export const PLUS_WEEKLY_CREDITS = 100;

/** Credits granted for a completed checkout; dollars = quantity of the $1 credit price. */
export function creditsForCheckout(plan: CheckoutPlan, dollars: number): { credits: number; bucket: 'purchased' | 'subscription' } {
  if (plan === 'credits') return { credits: dollars * CREDITS_PER_DOLLAR, bucket: 'purchased' };
  if (CHECKOUT_PLANS[plan].tier === 'plus') return { credits: PLUS_WEEKLY_CREDITS, bucket: 'subscription' };
  return { credits: 0, bucket: 'purchased' };
}

export function checkoutPlanForPrice(priceId: string): CheckoutPlan | null {
  const entry = Object.entries(CHECKOUT_PLANS).find(([, plan]) => plan.price === priceId);
  return entry?.[0] as CheckoutPlan | undefined ?? null;
}

/** Monday in UTC is the idempotency key for the once-per-week Plus grant. */
export function plusWeekStart(date: Date): string {
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}
