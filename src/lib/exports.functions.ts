import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { EXPORT_LIMITS } from './plans';

/** Counts a free export or deducts credits atomically BEFORE the download is offered. */
export const recordExport = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ preset: z.string().min(1).max(40), height: z.number().int().min(1).max(1920), fps: z.union([z.literal(30), z.literal(60)]) }).parse(d))
  .handler(async ({ data, context }) => {
    const res = await context.supabase.rpc('record_export', {
      _preset: data.preset, _height: data.height, _fps: data.fps,
      _free_per_day: EXPORT_LIMITS.freeExportsPerDay, _free_max_height: EXPORT_LIMITS.freeMaxHeight,
      _cost_hd: EXPORT_LIMITS.creditCost.hd, _cost_fps60: EXPORT_LIMITS.creditCost.fps60,
    });
    if (res.error) return { ok: false as const, reason: 'error' as const, message: res.error.message };
    const r = res.data as { ok: boolean; paid_with?: string; credits?: number; free_left?: number; reason?: string; needed?: number; missing?: number };
    if (!r.ok) {
      return { ok: false as const, reason: (r.reason === 'free_limit' ? 'free_limit' : 'credits') as 'free_limit' | 'credits',
        message: r.reason === 'free_limit'
          ? `You've used your ${EXPORT_LIMITS.freeExportsPerDay} free exports today. Buy credits or upgrade to export more.`
          : `This export needs ${r.needed} credits; you're ${r.missing} short.` };
    }
    return { ok: true as const, paidWith: r.paid_with ?? 'free', credits: r.credits ?? 0, freeLeft: r.free_left ?? null };
  });

export const getExportAllowance = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const start = new Date(); start.setUTCHours(0, 0, 0, 0);
    const { getMembershipFor } = await import('./membership.server');
    const [membership, used] = await Promise.all([
      getMembershipFor(context.supabase, context.userId),
      context.supabase.from('exports').select('id', { count: 'exact', head: true }).eq('paid_with', 'free').gte('created_at', start.toISOString()),
    ]);
    return { premium: membership.tier === 'premium', freeLeft: Math.max(0, EXPORT_LIMITS.freeExportsPerDay - (used.count ?? 0)) };
  });
