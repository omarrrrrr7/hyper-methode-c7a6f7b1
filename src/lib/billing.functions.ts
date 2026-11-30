import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { CHECKOUT_PLANS, PLUS_PRODUCT, PREMIUM_PRODUCT, creditsForCheckout, type CheckoutPlan } from './billing-plans';
import { stripeClient } from './billing.server';

const planIds = Object.keys(CHECKOUT_PLANS) as [CheckoutPlan, ...CheckoutPlan[]];

async function findCustomer(stripe: ReturnType<typeof stripeClient>, email: string) {
  const list = await stripe.customers.list({ email, limit: 1 });
  return list.data[0]?.id;
}

export const createCheckout = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ plan: z.enum(planIds), dollars: z.number().int().min(5).max(100).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const email = typeof context.claims.email === 'string' ? context.claims.email : undefined;
    const stripe = stripeClient();
    const plan = CHECKOUT_PLANS[data.plan];
    const customer = email ? await findCustomer(stripe, email) : undefined;
    const origin = new URL(getRequest().url).origin;
    const session = await stripe.checkout.sessions.create({
      mode: plan.mode,
      ...(customer ? { customer } : email ? { customer_email: email } : {}),
      client_reference_id: context.userId,
      metadata: { user_id: context.userId, plan: data.plan },
      line_items: [{ price: plan.price, quantity: data.plan === 'credits' ? (data.dollars ?? 10) : 1  }],
      success_url: `${origin}/credits?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/pricing`,
    });
    if (!session.url) throw new Error('Checkout could not be started.');
    return { url: session.url };
  });

export const confirmCheckout = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ sessionId: z.string().regex(/^cs_[A-Za-z0-9_]+$/).max(255) }).parse(d))
  .handler(async ({ data, context }) => {
    const stripe = stripeClient();
    const session = await stripe.checkout.sessions.retrieve(data.sessionId, { expand: ['line_items'] });
    if (session.metadata?.['user_id'] !== context.userId) throw new Error('This checkout belongs to another account.');
    if (session.status !== 'complete' || (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required')) return { granted: 0, status: 'pending' as const };
    const plan = z.enum(planIds).parse(session.metadata?.['plan']);
    const dollars = session.line_items?.data[0]?.quantity ?? 0;
    const { credits, bucket } = creditsForCheckout(plan, dollars);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.rpc('record_checkout', { _session: session.id, _user: context.userId, _plan: plan, _credits: credits, _bucket: bucket });
    if (result.error) throw new Error('Payment received but could not be recorded. Please contact us.');
    return { granted: result.data ? credits : 0, status: 'complete' as const };
  });

export const getMembership = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const lifetime = await context.supabase.from('payments').select('plan').eq('plan', 'premium_lifetime').limit(1);
    if (lifetime.data?.length) return { tier: 'premium' as const, renews: null, lifetime: true };
    const email = typeof context.claims.email === 'string' ? context.claims.email : undefined;
    if (!email) return { tier: 'free' as const, renews: null, lifetime: false };
    const stripe = stripeClient();
    const customer = await findCustomer(stripe, email);
    if (!customer) return { tier: 'free' as const, renews: null, lifetime: false };
    const subs = await stripe.subscriptions.list({ customer, status: 'active', limit: 5 });
    for (const product of [PREMIUM_PRODUCT, PLUS_PRODUCT]) {
      const sub = subs.data.find((s) => s.items.data.some((i) => i.price.product === product));
      if (sub) return { tier: product === PREMIUM_PRODUCT ? 'premium' as const : 'plus' as const, renews: new Date((sub.items.data[0]?.current_period_end ?? 0) * 1000).toISOString(), lifetime: false };
    }
    return { tier: 'free' as const, renews: null, lifetime: false };
  });

export const openBillingPortal = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = typeof context.claims.email === 'string' ? context.claims.email : undefined;
    const stripe = stripeClient();
    const customer = email ? await findCustomer(stripe, email) : undefined;
    if (!customer) throw new Error('No billing account yet.');
    const portal = await stripe.billingPortal.sessions.create({ customer, return_url: `${new URL(getRequest().url).origin}/credits` });
    return { url: portal.url };
  });
