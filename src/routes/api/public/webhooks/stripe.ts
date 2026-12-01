import { createFileRoute } from '@tanstack/react-router';
import Stripe from 'stripe';
import { z } from 'zod';
import { stripeClient } from '@/lib/billing.server';
import { grantCurrentPlusWeek, processCheckoutSession, syncSubscription } from '@/lib/billing-processing.server';
import { CHECKOUT_PLANS } from '@/lib/billing-plans';

const eventShape = z.object({ id: z.string().min(1), type: z.string().min(1), data: z.object({ object: z.unknown() }) });

export const Route = createFileRoute('/api/public/webhooks/stripe')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env['STRIPE_WEBHOOK_SECRET'];
        const signature = request.headers.get('stripe-signature');
        if (!secret || !signature) return new Response('Webhook is not configured', { status: 400 });
        let event: Stripe.Event;
        try {
          event = stripeClient().webhooks.constructEvent(await request.text(), signature, secret);
          eventShape.parse(event);
        } catch {
          return new Response('Invalid signature or payload', { status: 400 });
        }

        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const existing = await supabaseAdmin.from('stripe_events').select('event_id').eq('event_id', event.id).maybeSingle();
        if (existing.data) return Response.json({ received: true, duplicate: true });
        try {
          if (event.type === 'checkout.session.completed') {
            const object = event.data.object as Stripe.Checkout.Session;
            const session = await stripeClient().checkout.sessions.retrieve(object.id, { expand: ['line_items'] });
            await processCheckoutSession(session);
          } else if (event.type === 'customer.subscription.created' || event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
            await syncSubscription(event.data.object as Stripe.Subscription);
          } else if (event.type === 'invoice.paid' || event.type === 'invoice.payment_failed') {
            const invoice = event.data.object as Stripe.Invoice;
            const subscriptionId = typeof invoice.subscription === 'string' ? invoice.subscription : invoice.subscription?.id;
            if (subscriptionId) {
              const subscription = await stripeClient().subscriptions.retrieve(subscriptionId, { expand: ['items'] });
              const synced = await syncSubscription(subscription);
              if (event.type === 'invoice.paid' && CHECKOUT_PLANS[synced.plan].tier === 'plus') await grantCurrentPlusWeek(synced.userId);
            }
          } else if (event.type === 'charge.refunded') {
            const charge = event.data.object as Stripe.Charge;
            const paymentIntent = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
            if (paymentIntent) {
              const refunded = await supabaseAdmin.rpc('refund_payment', { _payment_intent: paymentIntent });
              if (refunded.error) throw new Error(refunded.error.message);
            }
          }
          const recorded = await supabaseAdmin.from('stripe_events').insert({ event_id: event.id, event_type: event.type });
          if (recorded.error) throw new Error(recorded.error.message);
          return Response.json({ received: true });
        } catch (error) {
          console.error('Stripe webhook failed', event.type, error instanceof Error ? error.message : 'Unknown error');
          return new Response('Webhook processing failed', { status: 500 });
        }
      },
    },
  },
});
