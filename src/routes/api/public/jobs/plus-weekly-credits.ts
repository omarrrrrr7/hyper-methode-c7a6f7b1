import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { grantPlusWeek } from '@/lib/polar.server';

export const Route = createFileRoute('/api/public/jobs/plus-weekly-credits')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const subs = await supabaseAdmin.from('polar_subscriptions').select('user_id')
          .like('plan', 'plus_%').in('status', ['active', 'trialing']).is('revoked_at', null)
          .gt('current_period_end', new Date().toISOString()).limit(1000);
        if (subs.error) return Response.json({ error: subs.error.message }, { status: 500 });
        let granted = 0;
        for (const userId of new Set((subs.data ?? []).map((s) => s.user_id))) {
          if (await grantPlusWeek(supabaseAdmin, userId)) granted += 1;
        }
        return Response.json({ ok: true, eligible: subs.data?.length ?? 0, granted });
      },
    },
  },
});
