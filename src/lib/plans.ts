// HYPER METHODE plan config: one place for Polar product IDs, what each plan grants,
// export limits and desktop-app access. Product IDs come from the Polar SANDBOX dashboard.
// Leave an ID empty until it exists; checkout for that plan then shows a clear "not set up yet" message.

export type PlanTier = 'free' | 'premium' | 'plus';

export const POLAR_PLANS = {
  premium_monthly: { productId: '', tier: 'premium', kind: 'subscription', label: 'Premium · Monthly', price: '$9.99 every month', credits: 0 },
  premium_quarterly: { productId: '', tier: 'premium', kind: 'subscription', label: 'Premium · Quarterly', price: '$24.99 every 3 months', credits: 0 },
  premium_lifetime: { productId: '', tier: 'premium', kind: 'one_time', label: 'Premium · Lifetime', price: '$99.99 once', credits: 0 },
  plus_monthly: { productId: '', tier: 'plus', kind: 'subscription', label: 'Plus · Monthly', price: '$4.99 every month', credits: 0 },
  plus_quarterly: { productId: '', tier: 'plus', kind: 'subscription', label: 'Plus · Quarterly', price: '$12.49 every 3 months', credits: 0 },
  credits_100: { productId: '', tier: 'credits', kind: 'one_time', label: '100 credits', price: '$5', credits: 100 },
  credits_200: { productId: '', tier: 'credits', kind: 'one_time', label: '200 credits', price: '$10', credits: 200 },
  credits_400: { productId: '', tier: 'credits', kind: 'one_time', label: '400 credits', price: '$20', credits: 400 },
  credits_1000: { productId: '', tier: 'credits', kind: 'one_time', label: '1,000 credits', price: '$50', credits: 1000 },
} as const;

export type PolarPlan = keyof typeof POLAR_PLANS;
export const POLAR_PLAN_IDS = Object.keys(POLAR_PLANS) as [PolarPlan, ...PolarPlan[]];
export const CREDIT_PACKS = POLAR_PLAN_IDS.filter((id) => POLAR_PLANS[id].tier === 'credits');

export const PLUS_WEEKLY_CREDITS = 100;

export const EXPORT_LIMITS = {
  freeExportsPerDay: 2,
  freeMaxHeight: 720,
  /** Plus/credit cost per browser export: HD 6, plus 6 more for 60 fps. */
  creditCost: { hd: 6, fps60: 6 },
  maxInputBytes: 200 * 1024 * 1024,
  maxInputSeconds: 60,
} as const;

export const DESKTOP_APP = {
  /** Plans that may download the desktop app and activate devices. */
  allowedTiers: ['premium', 'plus'] as PlanTier[],
  maxActiveDevices: 2,
  tokenHours: 24,
  latestVersion: '0.0.0',
  windowsDownloadUrl: '',
  releaseNotesUrl: '',
};

export function planForProduct(productId: string | null | undefined): PolarPlan | null {
  if (!productId) return null;
  return POLAR_PLAN_IDS.find((id) => POLAR_PLANS[id].productId === productId) ?? null;
}

export function creditsForOrder(plan: PolarPlan): number {
  return POLAR_PLANS[plan].credits;
}

/** Monday (UTC) of the week — the once-per-week key for Plus credits. */
export function weekStart(date: Date): string {
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}

/** Credits a browser export costs a Plus or credit user. */
export function exportCreditCost(fps: 30 | 60): number {
  return EXPORT_LIMITS.creditCost.hd + (fps === 60 ? EXPORT_LIMITS.creditCost.fps60 : 0);
}
