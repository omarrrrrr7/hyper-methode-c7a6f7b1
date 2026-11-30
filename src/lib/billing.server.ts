import Stripe from 'stripe';
export function stripeClient() {
  const key = process.env['STRIPE_SECRET_KEY'];
  if (!key) throw new Error('Payments are not configured.');
  return new Stripe(key, { apiVersion: '2025-08-27.basil' as Stripe.LatestApiVersion });
}
