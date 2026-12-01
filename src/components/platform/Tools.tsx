import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, Copy, Download, FileSearch, Film, LoaderCircle, Settings2, Upload, WandSparkles } from 'lucide-react';
import { toast } from 'sonner';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { ProcessingJobs } from './ProcessingJobs';
import { startProcessing } from '@/lib/processing.functions';
import { supabase } from '@/integrations/supabase/client';
import { workspaceQuery } from '@/lib/workspace-query';
import { uploadVideo } from '@/lib/video-upload';
import { aspectRatio, browserVideoRecommendations, processingCreditEstimate, TOOL_CREDIT_COSTS, type BrowserVideoMetadata, type OutputFrameRate, type OutputResolution } from '@/lib/tool-rules';

type ToolMode = 'checker' | 'tiktok' | 'enhancer' | 'post';

const content = {
  checker: {
    eyebrow: 'ADVANCED VIDEO CHECKER',
    title: 'Know your original.',
    description: 'Inspect real browser-readable metadata and download a technical report.',
    cost: TOOL_CREDIT_COSTS.checker,
  },
  tiktok: {
    eyebrow: 'TIKTOK HD OPTIMIZER',
    title: 'Prepare every export decision.',
    description: 'Configure a compatibility-focused vertical preset without promising to bypass platform compression.',
    cost: TOOL_CREDIT_COSTS.tiktokHd,
  },
  enhancer: {
    eyebrow: 'PROFESSIONAL VIDEO ENHANCER',
    title: 'Preview your color direction.',
    description: 'Compare your original with live brightness, contrast, and saturation adjustments.',
    cost: TOOL_CREDIT_COSTS.tiktokHd,
  },
  post: {
    eyebrow: 'SOCIAL POST STUDIO',
    title: 'Prepare the whole post.',
    description: 'Review your video, write the caption, and prepare your platform settings.',
    cost: 0,
  },
} as const;

export function ToolWorkspace({ mode }: { mode: ToolMode }) {
  const { data } = useSuspenseQuery(workspaceQuery);
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [selectedId, setSelectedId] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [metadata, setMetadata] = useState<BrowserVideoMetadata | null>(null);
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [caption, setCaption] = useState('');
  const [platform, setPlatform] = useState('TikTok');
  const [resolution, setResolution] = useState<OutputResolution>('HD');
  const [fps, setFps] = useState<OutputFrameRate>('60 FPS');
  const [remux, setRemux] = useState(false);
  const [fastStart, setFastStart] = useState(true);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const selected = data.videos.find((video) => video.id === selectedId);
  const copy = content[mode];
  const processingCost = processingCreditEstimate(resolution, fps);
  const runProcessing = useServerFn(startProcessing);
  const hasActiveJobs = data.jobs.some((job) => job.status === 'queued' || job.status === 'processing');
  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = window.setInterval(() => void queryClient.invalidateQueries({ queryKey: ['workspace'] }), 5000);
    return () => window.clearInterval(timer);
  }, [queryClient, hasActiveJobs]);

  async function processSelected() {
    if (!selected || (resolution !== 'HD' && resolution !== '4K') || (fps !== '30 FPS' && fps !== '60 FPS' && fps !== '120 FPS')) return;
    setProcessing(true);
    try {
      await runProcessing({ data: { videoId: selected.id, resolution, frameRate: fps } });
      toast.success('Processing started. Your result will appear here when it is ready.');
      await queryClient.invalidateQueries({ queryKey: ['workspace'] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Processing could not start. Your credits were not charged.');
      await queryClient.invalidateQueries({ queryKey: ['workspace'] });
    } finally { setProcessing(false); }
  }

  async function openVideo(storageKey: string, download = false) {
    const result = await supabase.storage.from('videos').createSignedUrl(storageKey, 300, download ? { download: true } : {});
    if (result.error) {
      toast.error(result.error.message);
      return;
    }
    if (download) window.open(result.data.signedUrl, '_blank', 'noopener,noreferrer');
    else {
      setMetadata(null);
      setPreviewUrl(result.data.signedUrl);
    }
  }

  async function upload(file: File) {
    setBusy(true);
    try {
      const saved = await uploadVideo(file, data.profile.id);
      setSelectedId(saved.id);
      await queryClient.invalidateQueries({ queryKey: ['workspace'] });
      await openVideo(saved.storage_key);
      toast.success('Video uploaded securely.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  }

  function downloadReport() {
    if (!selected || !metadata) return;
    const report = {
      product: 'HYPER METHODE',
      inspectionScope: 'Browser-readable metadata; not a full FFprobe analysis',
      file: {
        name: selected.original_filename,
        bytes: selected.file_size,
        container: selected.original_filename.split('.').pop()?.toUpperCase(),
      },
      video: { ...metadata, aspectRatio: aspectRatio(metadata.width, metadata.height) },
      unavailableInBrowser: ['Codec', 'Profile', 'Level', 'Bitrate', 'FPS', 'Pixel format', 'Color metadata', 'HDR', 'Audio streams'],
      recommendations: browserVideoRecommendations(metadata),
      generatedAt: new Date().toISOString(),
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${selected.original_filename.replace(/\.[^.]+$/, '')}-hyper-methode-report.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(caption);
      toast.success('Caption copied.');
    } catch {
      toast.error('Clipboard access was unavailable. Select and copy the caption manually.');
    }
  }

  const filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
      <Button asChild variant="link" className="px-0 text-muted-foreground"><Link to="/dashboard"><ArrowLeft /> Back to dashboard</Link></Button>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl">
          <p className="section-label">{copy.eyebrow}</p>
          <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">{copy.title}</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{copy.description}</p>
        </div>
        <div className="rounded-full border border-border px-4 py-2 text-xs text-muted-foreground">
          {mode === 'checker' || mode === 'post' ? 'No processing charge' : `${processingCost} credits per export`}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.7fr)]">
        <section className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="flex flex-wrap gap-3">
            <select
              aria-label="Select an uploaded video"
              className="platform-input min-w-0 flex-1"
              value={selectedId}
              onChange={(event) => { setSelectedId(event.target.value); setPreviewUrl(''); setMetadata(null); }}
            >
              <option value="">Select an uploaded video</option>
              {data.videos.map((video) => <option key={video.id} value={video.id}>{video.original_filename}</option>)}
            </select>
            <Button variant="outline" disabled={!selected || busy} onClick={() => selected && void openVideo(selected.storage_key)}><Film /> Load video</Button>
            <Button disabled={busy} onClick={() => input.current?.click()}><Upload /> {busy ? 'Uploading…' : 'Upload'}</Button>
          </div>
          <input ref={input} type="file" accept="video/mp4,video/quicktime,.mp4,.mov" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); event.target.value = ''; }} />

          {previewUrl ? (
            mode === 'enhancer' ? (
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                <Preview label="ORIGINAL" url={previewUrl} onMetadata={setMetadata} />
                <Preview label="LIVE COLOR PREVIEW" url={previewUrl} filter={filter} />
              </div>
            ) : <Preview label={selected?.original_filename ?? 'VIDEO PREVIEW'} url={previewUrl} onMetadata={setMetadata} />
          ) : (
            <div className="mt-6 flex aspect-video flex-col items-center justify-center rounded-lg border border-dashed border-border text-center">
              {busy ? <LoaderCircle className="h-8 w-8 animate-spin text-primary" /> : <Film className="h-8 w-8 text-muted-foreground" />}
              <p className="mt-4 text-sm font-medium">{busy ? 'Uploading your original…' : 'Choose a video to begin'}</p>
              <p className="mt-2 max-w-sm text-xs leading-5 text-muted-foreground">MP4 or MOV, up to 100 MB. Files stay in your private library.</p>
            </div>
          )}
          {metadata && <p className="mt-4 text-xs text-muted-foreground">{metadata.width} × {metadata.height} · {aspectRatio(metadata.width, metadata.height)} · {metadata.duration.toFixed(2)} seconds</p>}
        </section>

        <aside className="rounded-xl border border-border bg-card p-6">
          {mode === 'checker' && <>
            <FileSearch className="h-6 w-6 text-primary" />
            <h2 className="mt-5 font-semibold">Browser inspection</h2>
            <dl className="mt-5 space-y-3 text-sm">
              <MetaRow label="Resolution" value={metadata ? `${metadata.width} × ${metadata.height}` : 'Load a video'} />
              <MetaRow label="Duration" value={metadata ? `${metadata.duration.toFixed(2)} s` : '—'} />
              <MetaRow label="Aspect ratio" value={metadata ? aspectRatio(metadata.width, metadata.height) : '—'} />
              <MetaRow label="File size" value={selected ? formatBytes(selected.file_size) : '—'} />
              <MetaRow label="Container" value={selected?.original_filename.split('.').pop()?.toUpperCase() ?? '—'} />
            </dl>
            <p className="mt-5 text-xs leading-5 text-muted-foreground">Codec, FPS, bitrate, pixel format, HDR, color, and audio stream analysis require the external inspection service. They are not estimated here.</p>
            {metadata && <ul className="mt-5 space-y-3">{browserVideoRecommendations(metadata).map((item) => <li key={item} className="flex gap-2 text-xs leading-5 text-muted-foreground"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{item}</li>)}</ul>}
            <Button className="mt-6 w-full" disabled={!metadata} onClick={downloadReport}><Download /> Download report</Button>
            <p className="mt-3 text-xs text-muted-foreground">This browser report is free. No credits are deducted.</p>
          </>}

          {mode === 'tiktok' && <>
            <Settings2 className="h-6 w-6 text-primary" />
            <h2 className="mt-5 font-semibold">Export preset</h2>
            <div className="mt-5 space-y-4 text-sm">
              <label className="block">Resolution<select className="platform-input mt-2" value={resolution} onChange={(event) => setResolution(event.target.value as OutputResolution)}><option value="HD">HD · 1080 × 1920</option><option value="4K">4K · 2160 × 3840</option></select></label>
              <label className="block">Frame rate<select className="platform-input mt-2" value={fps} onChange={(event) => setFps(event.target.value as OutputFrameRate)}><option>30 FPS</option><option>60 FPS</option><option>120 FPS</option></select></label>
              <MetaRow label="Video codec" value="H.264" /><MetaRow label="Audio codec" value="AAC" /><MetaRow label="Aspect ratio" value="9:16 vertical" />
              <label className="flex items-center gap-3"><input type="checkbox" checked={remux} onChange={(event) => setRemux(event.target.checked)} />Stream copy when compatible</label>
              <label className="flex items-center gap-3"><input type="checkbox" checked={fastStart} onChange={(event) => setFastStart(event.target.checked)} />Fast-start MP4</label>
            </div>
            <ProcessingNotice cost={processingCost} disabled={!selected || processing} busy={processing} onProcess={() => void processSelected()} />
          </>}

          {mode === 'enhancer' && <>
            <WandSparkles className="h-6 w-6 text-primary" />
            <h2 className="mt-5 font-semibold">Live color preview</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <label className="block text-sm">Resolution<select className="platform-input mt-2" value={resolution} onChange={(event) => setResolution(event.target.value as OutputResolution)}><option value="HD">HD</option><option value="4K">4K</option></select></label>
              <label className="block text-sm">Frame rate<select className="platform-input mt-2" value={fps} onChange={(event) => setFps(event.target.value as OutputFrameRate)}><option>30 FPS</option><option>60 FPS</option><option>120 FPS</option></select></label>
            </div>
            <div className="mt-6 space-y-5">
              <Slider label="Brightness" value={brightness} onChange={setBrightness} />
              <Slider label="Contrast" value={contrast} onChange={setContrast} />
              <Slider label="Saturation" value={saturation} onChange={setSaturation} />
            </div>
            <Button variant="outline" className="mt-5 w-full" onClick={() => { setBrightness(100); setContrast(100); setSaturation(100); }}>Reset adjustments</Button>
            <p className="mt-5 text-xs leading-5 text-muted-foreground">The sliders are a browser-only color preview and are not applied to the exported file. Real processing uses AI upscaling and frame interpolation at your selected resolution and frame rate.</p>
            <ProcessingNotice cost={processingCost} disabled={!selected || processing} busy={processing} onProcess={() => void processSelected()} />
          </>}

          {mode === 'post' && <>
            <h2 className="font-semibold">Post details</h2>
            <label className="mt-5 block text-sm">Platform<select className="platform-input mt-2" value={platform} onChange={(event) => setPlatform(event.target.value)}><option>TikTok</option><option>Instagram Reels</option><option>YouTube Shorts</option></select></label>
            <label className="mt-4 block text-sm">Caption<textarea className="platform-input mt-2 min-h-36 resize-y" maxLength={2200} value={caption} onChange={(event) => setCaption(event.target.value)} placeholder={`Write your ${platform} caption…`} /></label>
            <p className="mt-2 text-right text-xs text-muted-foreground">{caption.length} / 2200</p>
            <Button variant="outline" className="mt-4 w-full" disabled={!caption} onClick={() => void copyCaption()}><Copy /> Copy caption</Button>
            <Button className="mt-3 w-full" disabled={!selected} onClick={() => selected && void openVideo(selected.storage_key, true)}><Download /> Download original</Button>
            <p className="mt-5 text-xs leading-5 text-muted-foreground">Automatic publishing is off. It will only be offered after an authorized social platform integration is connected.</p>
          </>}
        </aside>
      </div>
      <ProcessingJobs jobs={data.jobs} videos={data.videos} />
    </div>
  );
}

function Preview({ label, url, filter, onMetadata }: { label: string; url: string; filter?: string; onMetadata?: (metadata: BrowserVideoMetadata) => void }) {
  return <div className="min-w-0"><p className="section-label mb-3 truncate text-muted-foreground">{label}</p><video controls preload="metadata" src={url} style={{ filter }} className="aspect-video w-full rounded-lg bg-background" onLoadedMetadata={(event) => onMetadata?.({ width: event.currentTarget.videoWidth, height: event.currentTarget.videoHeight, duration: event.currentTarget.duration })} /></div>;
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-center justify-between gap-4 border-b border-border pb-3"><dt className="text-muted-foreground">{label}</dt><dd className="text-right font-medium">{value}</dd></div>;
}

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <label className="block text-sm"><span className="flex justify-between"><span>{label}</span><span className="text-muted-foreground">{value}%</span></span><input aria-label={label} className="mt-3 w-full accent-primary" type="range" min="50" max="150" value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

function ProcessingNotice({ cost, disabled, busy, onProcess }: { cost: number; disabled: boolean; busy: boolean; onProcess: () => void }) {
  return <div className="mt-6 rounded-lg border border-border bg-background p-4"><p className="text-sm font-medium">Real export processing</p><p className="mt-2 text-xs leading-5 text-muted-foreground">Cost: {cost} credits. Credits are deducted when the job starts and automatically refunded if it fails.</p><Button className="mt-4 w-full" disabled={disabled} onClick={onProcess}>{busy ? <LoaderCircle className="animate-spin" /> : <WandSparkles />}{busy ? 'Starting job…' : 'Process video'}</Button></div>;
}

function formatBytes(bytes: number) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;
}
