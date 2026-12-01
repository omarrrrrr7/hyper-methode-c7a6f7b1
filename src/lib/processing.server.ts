import { z } from 'zod';
import { MAX_PROCESSED_BYTES, processingTarget, REPLICATE_VIDEO_MODEL_VERSION } from './processing-rules';

const GATEWAY = 'https://connector-gateway.lovable.dev/replicate/v1';
const predictionSchema = z.object({
  id: z.string().min(1).max(255),
  status: z.enum(['starting', 'processing', 'succeeded', 'failed', 'canceled']),
  output: z.union([z.string().url(), z.array(z.string().url()), z.null()]).optional(),
  error: z.unknown().optional(),
});
export type ReplicatePrediction = z.infer<typeof predictionSchema>;

export async function replicateFetch(path: string, init?: RequestInit) {
  const lovableKey = process.env['LOVABLE_API_KEY'];
  const connectionKey = process.env['REPLICATE_API_KEY'];
  if (!lovableKey || !connectionKey) throw new Error('Replicate is not connected. Add the Replicate connection and try again.');
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${lovableKey}`);
  headers.set('X-Connection-Api-Key', connectionKey);
  headers.set('Content-Type', 'application/json');
  const response = await fetch(`${GATEWAY}${path}`, { ...init, headers, redirect: 'manual' });
  if (!response.ok) {
    const body = (await response.text()).slice(0, 600);
    if (response.status === 402) throw new Error('Your Replicate account has no credit. Add billing in Replicate, then try again.');
    throw new Error(`Replicate request failed (${response.status}): ${body}`);
  }
  return response;
}

export async function createPrediction(input: { video: string; resolution: 'HD' | '4K'; frameRate: '30 FPS' | '60 FPS' | '120 FPS'; callback: string }) {
  const response = await replicateFetch('/predictions', {
    method: 'POST',
    body: JSON.stringify({
      version: REPLICATE_VIDEO_MODEL_VERSION,
      input: {
        video: input.video,
        ...processingTarget(input.resolution, input.frameRate),
        processing_type: 'standard',
        scene: 'common',
      },
      webhook: input.callback,
      webhook_events_filter: ['start', 'completed'],
    }),
  });
  return predictionSchema.parse(await response.json());
}

export async function getPrediction(id: string) {
  const safeId = z.string().regex(/^[A-Za-z0-9]+$/).max(255).parse(id);
  const response = await replicateFetch(`/predictions/${safeId}`);
  return predictionSchema.parse(await response.json());
}

function outputUrl(prediction: ReplicatePrediction) {
  const value = Array.isArray(prediction.output) ? prediction.output[0] : prediction.output;
  if (!value) throw new Error('The processing service returned no output file.');
  const url = new URL(value);
  if (url.protocol !== 'https:' || !(url.hostname === 'replicate.delivery' || url.hostname.endsWith('.replicate.delivery'))) {
    throw new Error('The processing service returned an unsafe output location.');
  }
  return value;
}

export async function applyPrediction(jobId: string, prediction: ReplicatePrediction) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: job, error: jobError } = await supabaseAdmin.from('processing_jobs').select('*').eq('id', jobId).single();
  if (jobError || !job) throw new Error('Processing job not found.');
  if (job.provider_job_id !== prediction.id) throw new Error('Processing callback does not match this job.');
  if (job.status === 'done' || job.status === 'failed') return { status: job.status, duplicate: true };

  if (prediction.status === 'failed' || prediction.status === 'canceled') {
    const reason = typeof prediction.error === 'string' ? prediction.error : 'The processing service could not complete this export.';
    await supabaseAdmin.rpc('fail_processing_job', { _job: jobId, _error: reason });
    return { status: 'failed' as const, duplicate: false };
  }
  if (prediction.status !== 'succeeded') return { status: 'processing' as const, duplicate: false };

  try {
    const source = await fetch(outputUrl(prediction), { redirect: 'manual' });
    if (!source.ok) throw new Error(`Could not retrieve the processed file (${source.status}).`);
    const length = Number(source.headers.get('content-length') ?? 0);
    if (length > MAX_PROCESSED_BYTES) throw new Error('The processed file exceeds the 100 MB output limit. Your credits were refunded.');
    const bytes = await source.arrayBuffer();
    if (bytes.byteLength <= 0 || bytes.byteLength > MAX_PROCESSED_BYTES) throw new Error('The processed file is empty or exceeds the 100 MB output limit. Your credits were refunded.');
    const key = `${job.user_id}/${job.id}.mp4`;
    const upload = await supabaseAdmin.storage.from('processed-videos').upload(key, bytes, { contentType: 'video/mp4', upsert: true });
    if (upload.error) throw new Error(upload.error.message);
    const completed = await supabaseAdmin.rpc('complete_processing_job', { _job: jobId, _output_key: key });
    if (completed.error) throw new Error(completed.error.message);
    return { status: 'done' as const, duplicate: !completed.data };
  } catch (error) {
    await supabaseAdmin.rpc('fail_processing_job', {
      _job: jobId,
      _error: error instanceof Error ? error.message : 'Could not save the processed file.',
    });
    throw error;
  }
}
