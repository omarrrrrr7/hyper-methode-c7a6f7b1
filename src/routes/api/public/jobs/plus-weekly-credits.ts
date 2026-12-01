import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { plusWeekStart } from '@/lib/billing-plans';

export const Route = createFileRoute('/api/public/jobs/plus-weekly-credits')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const subscriptions = await supabaseAdmin.from('subscriptions').select('user_id').like('plan', 'plus_%').in('status', ['active', 'trialing']).gt('current_period_end', new Date().toISOString()).limit(1000);
        if (subscriptions.error) return Response.json({ error: subscriptions.error.message }, { status: 500 });
        let granted = 0;
        for (const subscription of subscriptions.data ?? []) {
          const result = await supabaseAdmin.rpc('grant_plus_weekly', { _user: subscription.user_id, _week_start: plusWeekStart(new Date()) });
          if (result.error) return Response.json({ error: result.error.message }, { status: 500 });
          if (result.data) granted += 1;
        }
        return Response.json({ ok: true, eligible: subscriptions.data?.length ?? 0, granted });
      },
    },
  },
});
