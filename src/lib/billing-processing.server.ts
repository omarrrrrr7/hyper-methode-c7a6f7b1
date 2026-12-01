import Stripe from 'stripe';
import { z } from 'zod';
import { CHECKOUT_PLANS, checkoutPlanForPrice, creditsForCheckout, plusWeekStart, type CheckoutPlan } from './billing-plans';
import { stripeClient } from './billing.server';

const planSchema = z.enum(Object.keys(CHECKOUT_PLANS) as [CheckoutPlan, ...CheckoutPlan[]]);
const userSchema = z.string().uuid();

export async function syncSubscription(subscription: Stripe.Subscription, fallbackUserId?: string) {
  const stripe = stripeClient();
  let userId = userSchema.safeParse(subscription.metadata['user_id']).success ? subscription.metadata['user_id']! : fallbackUserId;
  if (!userId) {
    const sessions = await stripe.checkout.sessions.list({ subscription: subscription.id, limit: 1 });
    const candidate = sessions.data[0]?.metadata?.['user_id'];
    if (candidate && userSchema.safeParse(candidate).success) userId = candidate;
  }
  const metadataPlan = planSchema.safeParse(subscription.metadata['plan']);
  const plan = metadataPlan.success ? metadataPlan.data : checkoutPlanForPrice(subscription.items.data[0]?.price.id ?? '');
  if (!userId || !plan) throw new Error('Subscription is missing its HYPER METHODE account or plan metadata.');
  const customer = typeof subscription.customer === 'string' ? subscription.customer : subscription.customer.id;
  const periodEnd = subscription.items.data[0]?.current_period_end;
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const saved = await supabaseAdmin.from('subscriptions').upsert({
    user_id: userId,
    stripe_customer_id: customer,
    stripe_subscription_id: subscription.id,
    plan,
    status: subscription.status,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: subscription.cancel_at_period_end,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'stripe_subscription_id' });
  if (saved.error) throw new Error(saved.error.message);
  return { userId, plan };
}

export async function grantCurrentPlusWeek(userId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const granted = await supabaseAdmin.rpc('grant_plus_weekly', { _user: userId, _week_start: plusWeekStart(new Date()) });
  if (granted.error) throw new Error(granted.error.message);
  return granted.data;
}

export async function processCheckoutSession(session: Stripe.Checkout.Session, expectedUserId?: string) {
  if (session.status !== 'complete' || (session.payment_status !== 'paid' && session.payment_status !== 'no_payment_required')) return { granted: 0, status: 'pending' as const };
  const userId = userSchema.parse(session.metadata?.['user_id']);
  if (expectedUserId && userId !== expectedUserId) throw new Error('This checkout belongs to another account.');
  const plan = planSchema.parse(session.metadata?.['plan']);
  const dollars = session.line_items?.data[0]?.quantity ?? 0;
  const { credits, bucket } = creditsForCheckout(plan, dollars);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const recorded = await supabaseAdmin.rpc('record_checkout', {
    _session: session.id,
    _user: userId,
    _plan: plan,
    _credits: bucket === 'subscription' ? 0 : credits,
    _bucket: bucket,
  });
  if (recorded.error) throw new Error('Payment received but could not be recorded. Please contact us.');
  const paymentIntent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id ?? null;
  await supabaseAdmin.from('payments').update({ stripe_payment_intent: paymentIntent, status: 'complete' }).eq('stripe_session_id', session.id);

  let granted = recorded.data ? credits : 0;
  if (bucket === 'subscription') {
    if (typeof session.subscription !== 'string' && !session.subscription?.id) throw new Error('Plus checkout has no subscription.');
    const subscriptionId = typeof session.subscription === 'string' ? session.subscription : session.subscription!.id;
    const subscription = await stripeClient().subscriptions.retrieve(subscriptionId, { expand: ['items'] });
    await syncSubscription(subscription, userId);
    granted = await grantCurrentPlusWeek(userId) ? credits : 0;
  }
  return { granted, status: 'complete' as const };
}

export function portalError(error: unknown): Error {
  const message = error instanceof Error ? error.message : '';
  if (/No configuration provided|customer portal.*not.*enabled|billing_portal_configuration/i.test(message)) {
    return new Error('The Stripe customer portal is not enabled yet. Enable it in Stripe under Settings → Billing → Customer portal, then try again.');
  }
  return error instanceof Error ? error : new Error('The billing portal is unavailable right now.');
}
