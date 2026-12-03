import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { POLAR_PLANS, POLAR_PLAN_IDS } from './plans';
import { polarClient } from './polar.server';

function appOrigin() {
  const origin = new URL(getRequest().url).origin;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    ? 'https://id-preview--2d1015f4-d46c-5c7c-a996-ef5c87f071c8.lovable.app'
    : origin;
}

export const createCheckout = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ plan: z.enum(POLAR_PLAN_IDS) }).parse(d))
  .handler(async ({ data, context }) => {
    const plan = POLAR_PLANS[data.plan];
    if (!plan.productId) return { url: null, error: `${plan.label} is not set up in Polar yet.` };
    const email = typeof context.claims.email === 'string' ? context.claims.email : undefined;
    try {
      const checkout = await polarClient().checkouts.create({
        products: [plan.productId],
        external_customer_id: context.userId,
        ...(email ? { customer_email: email } : {}),
        metadata: { user_id: context.userId, plan: data.plan },
        success_url: `${appOrigin()}/credits?checkout=success`,
      });
      return { url: checkout.url, error: null };
    } catch (error) {
      console.error('Polar checkout failed', error instanceof Error ? error.message : error);
      return { url: null, error: 'Checkout could not be started. Please try again in a moment.' };
    }
  });

export const openBillingPortal = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      const session = await polarClient().customerSessions.create({ external_customer_id: context.userId, return_url: `${appOrigin()}/credits` });
      return { url: session.customer_portal_url, error: null };
    } catch (error) {
      console.error('Polar portal failed', error instanceof Error ? error.message : error);
      return { url: null, error: 'The billing portal could not be opened. If you have never paid, there is nothing to manage yet.' };
    }
  });

export const getMembership = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getMembershipFor } = await import('./membership.server');
    return getMembershipFor(context.supabase, context.userId);
  });
