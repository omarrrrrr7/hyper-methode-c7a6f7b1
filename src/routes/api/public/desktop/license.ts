import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { issueLicense } from '@/lib/desktop.server';

const bodySchema = z.object({ device_id: z.string().min(8).max(128).regex(/^[A-Za-z0-9._:-]+$/), device_name: z.string().min(1).max(80).default('Computer') });

export const Route = createFileRoute('/api/public/desktop/license')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1];
        if (!token) return Response.json({ error: 'Sign in required', code: 'unauthorized' }, { status: 401 });
        const parsed = bodySchema.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: 'Invalid device_id or device_name', code: 'bad_request' }, { status: 400 });
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { data, error } = await supabaseAdmin.auth.getUser(token);
        if (error || !data.user) return Response.json({ error: 'Session expired. Sign in again.', code: 'unauthorized' }, { status: 401 });
        const result = await issueLicense(supabaseAdmin, data.user.id, parsed.data.device_id, parsed.data.device_name);
        if (!result.ok) return Response.json({ error: result.error, code: result.code }, { status: result.status });
        return Response.json({ token: result.token, expires_at: result.expiresAt, plan: result.plan }, { headers: { 'Cache-Control': 'no-store' } });
      },
    },
  },
});
