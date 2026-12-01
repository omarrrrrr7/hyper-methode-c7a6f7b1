import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, LoaderCircle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useServerFn } from '@tanstack/react-start';
import type { Tables } from '@/integrations/supabase/types';
import { supabase } from '@/integrations/supabase/client';
import { refreshProcessingJob } from '@/lib/processing.functions';
import { Button } from '@/components/ui/button';

export function ProcessingJobs({ jobs, videos }: { jobs: Tables<'processing_jobs'>[]; videos: Tables<'videos'>[] }) {
  const [busy, setBusy] = useState('');
  const cache = useQueryClient();
  const refresh = useServerFn(refreshProcessingJob);
  if (jobs.length === 0) return null;

  async function download(job: Tables<'processing_jobs'>) {
    if (!job.output_storage_key) return;
    const result = await supabase.storage.from('processed-videos').createSignedUrl(job.output_storage_key, 300, { download: true });
    if (result.error) toast.error(result.error.message);
    else window.open(result.data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function refreshJob(jobId: string) {
    setBusy(jobId);
    try {
      await refresh({ data: { jobId } });
      await cache.invalidateQueries({ queryKey: ['workspace'] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not refresh this job.');
    } finally { setBusy(''); }
  }

  return <section className="mt-8"><div className="flex items-center justify-between gap-4"><h2 className="text-lg font-semibold">Processing jobs</h2><span className="text-xs text-muted-foreground">Private results</span></div><div className="mt-4 divide-y divide-border border-y border-border">{jobs.map((job) => {
    const video = videos.find((item) => item.id === job.video_id);
    const active = job.status === 'queued' || job.status === 'processing';
    return <div key={job.id} className="flex flex-wrap items-center gap-3 py-4"><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{video?.original_filename ?? 'Video export'}</p><p className="mt-1 text-xs text-muted-foreground">{job.resolution} · {job.frame_rate} · {job.credit_cost} credits{job.credits_refunded ? ' · refunded' : ''}</p>{job.error_message && <p className="mt-2 text-xs text-destructive">{job.error_message}</p>}</div><span className={`inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-xs capitalize ${job.status === 'done' ? 'text-primary' : job.status === 'failed' ? 'text-destructive' : 'text-muted-foreground'}`}>{active && <LoaderCircle className="h-3 w-3 animate-spin" />}{job.status}</span>{active && <Button variant="ghost" size="icon" aria-label="Refresh processing status" disabled={busy === job.id} onClick={() => void refreshJob(job.id)}><RefreshCw className={busy === job.id ? 'animate-spin' : ''} /></Button>}{job.status === 'done' && <Button variant="outline" size="sm" onClick={() => void download(job)}><Download /> Download result</Button>}</div>;
  })}</div></section>;
}
