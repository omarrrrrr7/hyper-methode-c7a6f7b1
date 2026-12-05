import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { DESKTOP_APP } from './plans';

export const getDesktopAccess = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getMembershipFor } = await import('./membership.server');
    const [membership, devices, role] = await Promise.all([
      getMembershipFor(context.supabase, context.userId),
      context.supabase.from('devices').select('id,device_id,name,active,last_seen').eq('user_id', context.userId).order('last_seen', { ascending: false }),
      context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' }),
    ]);
    const allowed = DESKTOP_APP.allowedTiers.includes(membership.tier);
    return {
      allowed, tier: membership.tier, isAdmin: Boolean(role.data),
      downloadUrl: allowed ? DESKTOP_APP.windowsDownloadUrl : '', version: DESKTOP_APP.latestVersion,
      maxDevices: DESKTOP_APP.maxActiveDevices, devices: devices.data ?? [],
    };
  });

export const deactivateDevice = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const res = await context.supabase.from('devices').update({ active: false }).eq('id', data.id).select('id');
    if (res.error || !res.data?.length) throw new Error('Could not deactivate this device.');
    return { ok: true };
  });
