import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

async function adminClient(userId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const role = await supabaseAdmin.rpc('has_role', { _user_id: userId, _role: 'admin' });
  if (!role.data) throw new Error('Admins only.');
  return supabaseAdmin;
}

export const getAdminOverview = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await adminClient(context.userId);
    const [profiles, wallets, subs, orders, devices, events, adjustments, users] = await Promise.all([
      db.from('profiles').select('id,full_name,created_at').order('created_at', { ascending: false }).limit(500),
      db.from('credit_wallets').select('*'),
      db.from('polar_subscriptions').select('*').order('updated_at', { ascending: false }).limit(500),
      db.from('polar_orders').select('*').order('created_at', { ascending: false }).limit(500),
      db.from('devices').select('user_id,name,active,last_seen'),
      db.from('polar_events').select('*').order('processed_at', { ascending: false }).limit(200),
      db.from('credit_adjustments').select('*').order('created_at', { ascending: false }).limit(200),
      db.auth.admin.listUsers({ perPage: 500 }),
    ]);
    const emails = new Map((users.data?.users ?? []).map((u) => [u.id, u.email ?? '']));
    const rows = (profiles.data ?? []).map((p) => {
      const w = wallets.data?.find((x) => x.user_id === p.id);
      const sub = subs.data?.find((s) => s.user_id === p.id && !s.revoked_at && s.current_period_end && new Date(s.current_period_end) > new Date());
      const lifetime = orders.data?.some((o) => o.user_id === p.id && o.plan === 'premium_lifetime' && o.status === 'paid');
      return {
        id: p.id, name: p.full_name, email: emails.get(p.id) ?? '',
        plan: lifetime ? 'premium_lifetime' : sub?.plan ?? 'free',
        credits: (w?.trial_balance ?? 0) + (w?.subscription_balance ?? 0) + (w?.purchased_balance ?? 0),
        devices: (devices.data ?? []).filter((d) => d.user_id === p.id).map((d) => `${d.name}${d.active ? '' : ' (inactive)'}`),
      };
    });
    return { users: rows, subscriptions: subs.data ?? [], orders: orders.data ?? [], events: events.data ?? [], adjustments: adjustments.data ?? [] };
  });

export const adjustCredits = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ userId: z.string().uuid(), amount: z.number().int().min(-100000).max(100000).refine((n) => n !== 0), reason: z.string().trim().min(3).max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await adminClient(context.userId);
    const res = await db.rpc('admin_adjust_credits', { _admin: context.userId, _user: data.userId, _amount: data.amount, _reason: data.reason });
    if (res.error) throw new Error(res.error.message);
    return { purchasedBalance: res.data };
  });
