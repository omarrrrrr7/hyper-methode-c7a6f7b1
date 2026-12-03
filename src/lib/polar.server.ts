import { createPolar } from '@polar-sh/sdk/2026-10';
import { PLUS_WEEKLY_CREDITS, POLAR_PLANS, creditsForOrder, planForProduct, weekStart, type PolarPlan } from './plans';

export function polarEnvironment(): 'sandbox' | 'production' {
  return process.env['POLAR_ENVIRONMENT'] === 'production' ? 'production' : 'sandbox';
}

export function polarClient() {
  const accessToken = process.env['POLAR_ACCESS_TOKEN'];
  if (!accessToken) throw new Error('Payments are not set up yet. Please try again later.');
  return createPolar({ accessToken, environment: polarEnvironment() });
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The account comes only from checkout metadata or the external customer ID we set — never guessed. */
export function userFrom(metadata: Record<string, unknown> | null | undefined, externalId?: string | null): string | null {
  const fromMeta = metadata?.['user_id'];
  if (typeof fromMeta === 'string' && uuid.test(fromMeta)) return fromMeta;
  if (externalId && uuid.test(externalId)) return externalId;
  return null;
}

type Admin = (typeof import('@/integrations/supabase/client.server'))['supabaseAdmin'];

export async function upsertSubscription(admin: Admin, input: {
  id: string; userId: string; productId: string; status: string; periodEnd: string | null; cancelAtPeriodEnd: boolean; revoked?: boolean;
}) {
  const plan = planForProduct(input.productId);
  if (!plan) throw new Error(`Unknown Polar product ${input.productId}`);
  const row = {
    subscription_id: input.id,
    user_id: input.userId,
    plan,
    status: input.status,
    current_period_end: input.periodEnd,
    cancel_at_period_end: input.cancelAtPeriodEnd,
    updated_at: new Date().toISOString(),
    ...(input.revoked ? { revoked_at: new Date().toISOString() } : {}),
  };
  const saved = await admin.from('polar_subscriptions').upsert(row, { onConflict: 'subscription_id' });
  if (saved.error) throw new Error(saved.error.message);
  return plan;
}

export async function grantPlusWeek(admin: Admin, userId: string, now = new Date()) {
  const res = await admin.rpc('grant_polar_plus_weekly', { _user: userId, _week_start: weekStart(now), _credits: PLUS_WEEKLY_CREDITS });
  if (res.error) throw new Error(res.error.message);
  return Boolean(res.data);
}

export async function recordOrder(admin: Admin, order: {
  id: string; userId: string; productId: string; amount: number; currency: string; subscriptionId: string | null;
}): Promise<{ plan: PolarPlan; granted: boolean }> {
  const plan = planForProduct(order.productId);
  if (!plan) throw new Error(`Unknown Polar product ${order.productId}`);
  const res = await admin.rpc('record_polar_order', {
    _order: order.id, _user: order.userId, _plan: plan, _credits: creditsForOrder(plan),
    _amount: order.amount, _currency: order.currency, _subscription: order.subscriptionId ?? '',
  });
  if (res.error) throw new Error(res.error.message);
  return { plan, granted: Boolean(res.data) };
}

export function isPlus(plan: PolarPlan) { return POLAR_PLANS[plan].tier === 'plus'; }
