import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { POLAR_PLANS, type PlanTier, type PolarPlan } from './plans';

export type Membership = { tier: PlanTier; plan: PolarPlan | null; renews: string | null; endsAtPeriodEnd: boolean; lifetime: boolean };

/** Plan access: an active, unrevoked subscription (kept until period end after cancel) or an unrefunded lifetime order. */
export async function getMembershipFor(db: SupabaseClient<Database>, userId: string): Promise<Membership> {
  const [subs, lifetime] = await Promise.all([
    db.from('polar_subscriptions').select('*').eq('user_id', userId).is('revoked_at', null),
    db.from('polar_orders').select('order_id').eq('user_id', userId).eq('plan', 'premium_lifetime').eq('status', 'paid').limit(1),
  ]);
  if (lifetime.data?.length) return { tier: 'premium', plan: 'premium_lifetime', renews: null, endsAtPeriodEnd: false, lifetime: true };
  const now = Date.now();
  const live = (subs.data ?? []).filter((s) => ['active', 'trialing', 'canceled'].includes(s.status) && (!s.current_period_end || new Date(s.current_period_end).getTime() > now));
  const best = live.find((s) => s.plan.startsWith('premium')) ?? live.find((s) => s.plan.startsWith('plus'));
  if (!best) return { tier: 'free', plan: null, renews: null, endsAtPeriodEnd: false, lifetime: false };
  const plan = best.plan as PolarPlan;
  return { tier: POLAR_PLANS[plan].tier as PlanTier, plan, renews: best.current_period_end, endsAtPeriodEnd: best.cancel_at_period_end || best.status === 'canceled', lifetime: false };
}
