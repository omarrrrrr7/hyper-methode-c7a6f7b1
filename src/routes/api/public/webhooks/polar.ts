import { createFileRoute } from '@tanstack/react-router';
import { webhooks } from '@polar-sh/sdk/2026-10';
import { grantPlusWeek, isPlus, recordOrder, upsertSubscription, userFrom } from '@/lib/polar.server';

export const Route = createFileRoute('/api/public/webhooks/polar')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env['POLAR_WEBHOOK_SECRET'];
        if (!secret) return new Response('Webhook not configured', { status: 500 });
        const body = await request.text();
        const headers = {
          'webhook-id': request.headers.get('webhook-id') ?? '',
          'webhook-timestamp': request.headers.get('webhook-timestamp') ?? '',
          'webhook-signature': request.headers.get('webhook-signature') ?? '',
        };
        let event: Awaited<ReturnType<typeof webhooks.validateEvent>>;
        try {
          event = await webhooks.validateEvent(body, headers, secret);
        } catch (error) {
          if (error instanceof webhooks.PolarWebhookVerificationError) return new Response('Invalid signature', { status: 403 });
          if (error instanceof webhooks.PolarWebhookUnknownTypeError) return Response.json({ ignored: true });
          return new Response('Invalid payload', { status: 400 });
        }

        const eventId = headers['webhook-id'];
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const seen = await supabaseAdmin.from('polar_events').select('event_id').eq('event_id', eventId).maybeSingle();
        if (seen.data) return Response.json({ received: true, duplicate: true });

        let userId: string | null = null;
        let note = '';
        try {
          const e = event as { type: string; data: Record<string, any> };
          const d = e.data;
          if (e.type === 'order.paid') {
            userId = userFrom(d['metadata'], d['customer']?.external_id);
            if (!userId) note = 'missing user_id; not credited';
            else {
              const r = await recordOrder(supabaseAdmin, { id: d['id'], userId, productId: d['product_id'], amount: d['total_amount'] ?? 0, currency: d['currency'] ?? 'usd', subscriptionId: d['subscription_id'] ?? null });
              note = r.granted ? `recorded ${r.plan}` : `duplicate order ${d['id']}`;
            }
          } else if (e.type.startsWith('subscription.')) {
            userId = userFrom(d['metadata'], d['customer']?.external_id);
            if (!userId) note = 'missing user_id; ignored';
            else if (['subscription.created', 'subscription.active', 'subscription.updated', 'subscription.cycled', 'subscription.canceled', 'subscription.uncanceled', 'subscription.revoked'].includes(e.type)) {
              const revoked = e.type === 'subscription.revoked';
              const plan = await upsertSubscription(supabaseAdmin, {
                id: d['id'], userId, productId: d['product_id'],
                status: revoked ? 'revoked' : d['status'],
                periodEnd: revoked ? new Date().toISOString() : d['current_period_end'] ?? null,
                cancelAtPeriodEnd: Boolean(d['cancel_at_period_end']) || e.type === 'subscription.canceled',
                revoked,
              });
              if ((e.type === 'subscription.cycled' || e.type === 'subscription.active') && isPlus(plan)) {
                note = (await grantPlusWeek(supabaseAdmin, userId)) ? 'plus weekly credits granted' : 'plus week already granted';
              } else note = `${plan} ${e.type}`;
            }
          } else if (e.type === 'order.refunded') {
            const res = await supabaseAdmin.rpc('refund_polar_order', { _order: d['id'] });
            if (res.error) throw new Error(res.error.message);
            note = `refund ${res.data}`;
            userId = userFrom(d['metadata'], d['customer']?.external_id);
          }
          if (note.startsWith('missing')) console.warn('Polar webhook', e.type, note, eventId);
          const logged = await supabaseAdmin.from('polar_events').insert({ event_id: eventId, event_type: e.type, user_id: userId, note: note || null });
          if (logged.error && !logged.error.message.includes('duplicate')) throw new Error(logged.error.message);
          return Response.json({ received: true });
        } catch (error) {
          console.error('Polar webhook failed', event.type, error instanceof Error ? error.message : error);
          return new Response('Processing failed', { status: 500 });
        }
      },
    },
  },
});
