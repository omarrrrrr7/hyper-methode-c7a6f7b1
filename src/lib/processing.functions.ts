import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { applyPrediction, createPrediction, getPrediction } from './processing.server';

const settingsSchema = z.object({
  videoId: z.string().uuid(),
  resolution: z.enum(['HD', '4K']),
  frameRate: z.enum(['30 FPS', '60 FPS', '120 FPS']),
});

export const startProcessing = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => settingsSchema.parse(data))
  .handler(async ({ data, context }) => {
    const video = await context.supabase.from('videos').select('id,storage_key').eq('id', data.videoId).single();
    if (video.error || !video.data) throw new Error('Choose a video from your library.');
    const created = await context.supabase.rpc('create_processing_job', {
      _video: data.videoId,
      _resolution: data.resolution,
      _frame_rate: data.frameRate,
    });
    if (created.error || !created.data) throw new Error(created.error?.message ?? 'Could not create the processing job.');
    const jobId = created.data;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');

    try {
      const source = await supabaseAdmin.storage.from('videos').createSignedUrl(video.data.storage_key, 86400);
      if (source.error) throw new Error(source.error.message);
      const callbackSecret = process.env['PROCESSING_WEBHOOK_SECRET'];
      if (!callbackSecret) throw new Error('Processing callbacks are not configured.');
      const requestOrigin = new URL(getRequest().url).origin;
      const origin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(requestOrigin)
        ? 'https://id-preview--2d1015f4-d46c-5c7c-a996-ef5c87f071c8.lovable.app'
        : requestOrigin;
      const callback = `${origin}/api/public/processing/replicate?job=${jobId}&token=${encodeURIComponent(callbackSecret)}`;
      const prediction = await createPrediction({ video: source.data.signedUrl, resolution: data.resolution, frameRate: data.frameRate, callback });
      const updated = await supabaseAdmin.from('processing_jobs').update({
        provider_job_id: prediction.id,
        status: 'processing',
        updated_at: new Date().toISOString(),
      }).eq('id', jobId).eq('status', 'queued');
      if (updated.error) throw new Error(updated.error.message);
      return { jobId, status: 'processing' as const };
    } catch (error) {
      await supabaseAdmin.rpc('fail_processing_job', {
        _job: jobId,
        _error: error instanceof Error ? error.message : 'Could not start processing.',
      });
      throw error;
    }
  });

export const refreshProcessingJob = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ jobId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const job = await context.supabase.from('processing_jobs').select('id,provider_job_id,status').eq('id', data.jobId).single();
    if (job.error || !job.data) throw new Error('Processing job not found.');
    if (!job.data.provider_job_id || job.data.status === 'done' || job.data.status === 'failed') return { status: job.data.status };
    const prediction = await getPrediction(job.data.provider_job_id);
    return applyPrediction(job.data.id, prediction);
  });
