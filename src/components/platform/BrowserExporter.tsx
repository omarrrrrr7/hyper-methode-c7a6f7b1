import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AlertTriangle, ArrowLeft, Download, FileVideo, LoaderCircle, Play, X } from 'lucide-react';
import type { FFmpeg } from '@ffmpeg/ffmpeg';
import { Button } from '@/components/ui/button';
import { EXPORT_PRESETS, ffmpegArgs, outputSize, parseSourceFps, percentSaved, targetFps, type FitMode } from '@/lib/export-presets';
import { EXPORT_LIMITS, exportCreditCost } from '@/lib/plans';
import { getExportAllowance, recordExport } from '@/lib/exports.functions';

const CORE = 'https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm';
type Info = { size: number; width: number; height: number; duration: number; fps: number | null };
type Phase = 'idle' | 'loading' | 'encoding' | 'checking' | 'done' | 'error';

function fmtBytes(b: number) { return b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`; }

export function BrowserExporter() {
  const cache = useQueryClient();
  const fetchAllowance = useServerFn(getExportAllowance);
  const record = useServerFn(recordExport);
  const allowance = useQuery({ queryKey: ['export-allowance'], queryFn: () => fetchAllowance() });
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const cancelled = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [presetId, setPresetId] = useState(EXPORT_PRESETS[0]!.id);
  const [fit, setFit] = useState<FitMode>('pad');
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ url: string; size: number; width: number; height: number; fps: number; charged: string } | null>(null);

  const preset = EXPORT_PRESETS.find((p) => p.id === presetId)!;
  const premium = allowance.data?.premium ?? false;
  const freeLeft = allowance.data?.freeLeft ?? 0;
  const fps = targetFps(preset, info?.fps ?? null);
  const useFree = !premium && freeLeft > 0;
  const size = outputSize(preset, useFree ? EXPORT_LIMITS.freeMaxHeight : null);
  const cost = premium ? 0 : useFree ? 0 : exportCreditCost(fps);

  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  function pick(f: File | undefined) {
    setError(''); setResult(null); setInfo(null); setFile(null);
    if (!f) return;
    if (!/\.(mp4|mov|m4v|webm)$/i.test(f.name) && !f.type.startsWith('video/')) { setError('Unsupported file. Choose an MP4, MOV or WebM video.'); return; }
    if (f.size > EXPORT_LIMITS.maxInputBytes) { setError('This video is over 200 MB. Trim or compress it first.'); return; }
    const url = URL.createObjectURL(f);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      if (v.duration > EXPORT_LIMITS.maxInputSeconds) { setError('This video is longer than 60 seconds. Trim it first.'); return; }
      setFile(f); setInfo({ size: f.size, width: v.videoWidth, height: v.videoHeight, duration: v.duration, fps: null });
    };
    v.onerror = () => { URL.revokeObjectURL(url); setError('This browser cannot read that video. Try an MP4 (H.264) file.'); };
    v.src = url;
  }

  async function loadFfmpeg() {
    if (ffmpegRef.current?.loaded) return ffmpegRef.current;
    const [{ FFmpeg }, { toBlobURL }] = await Promise.all([import('@ffmpeg/ffmpeg'), import('@ffmpeg/util')]);
    const ff = new FFmpeg();
    ff.on('progress', ({ progress: p }) => setProgress(Math.min(100, Math.max(0, Math.round(p * 100)))));
    await ff.load({
      coreURL: await toBlobURL(`${CORE}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${CORE}/ffmpeg-core.wasm`, 'application/wasm'),
    });
    ffmpegRef.current = ff;
    return ff;
  }

  async function start() {
    if (!file || !info) return;
    cancelled.current = false; setError(''); setResult(null); setProgress(0); setPhase('loading');
    try {
      const ff = await loadFfmpeg();
      const { fetchFile } = await import('@ffmpeg/util');
      const ext = file.name.split('.').pop()?.toLowerCase() ?? 'mp4';
      const input = `input.${ext}`;
      await ff.writeFile(input, await fetchFile(file));
      let log = '';
      const onLog = ({ message }: { message: string }) => { log += message + '\n'; };
      ff.on('log', onLog);
      await ff.exec(['-hide_banner', '-i', input]).catch(() => undefined);
      ff.off('log', onLog);
      const sourceFps = parseSourceFps(log);
      setInfo((i) => (i ? { ...i, fps: sourceFps } : i));
      const outFps = targetFps(preset, sourceFps);
      setPhase('encoding');
      const code = await ff.exec(ffmpegArgs(preset, fit, size, outFps, input, 'output.mp4'));
      if (cancelled.current) return;
      if (code !== 0) throw new Error('encode_failed');
      const data = await ff.readFile('output.mp4');
      await ff.deleteFile(input).catch(() => undefined);
      await ff.deleteFile('output.mp4').catch(() => undefined);
      setPhase('checking');
      const allowed = await record({ data: { preset: preset.id, height: size.height, fps: outFps } });
      await Promise.all([cache.invalidateQueries({ queryKey: ['export-allowance'] }), cache.invalidateQueries({ queryKey: ['workspace'] })]);
      if (!allowed.ok) { setPhase('error'); setError(allowed.message); return; }
      const bytes = data instanceof Uint8Array ? data : new TextEncoder().encode(String(data));
      const blob = new Blob([bytes.slice().buffer], { type: 'video/mp4' });
      setResult({ url: URL.createObjectURL(blob), size: blob.size, width: size.width, height: size.height, fps: outFps,
        charged: allowed.paidWith === 'premium' ? 'Premium · unlimited' : allowed.paidWith === 'free' ? 'Free daily export' : `${allowed.credits} credits` });
      setPhase('done');
    } catch (e) {
      if (cancelled.current) return;
      const msg = e instanceof Error ? e.message : String(e);
      setPhase('error');
      setError(/memory|OOM|Aborted|RangeError/i.test(msg)
        ? 'Your browser ran out of memory. Try a shorter or smaller video, close other tabs, or use a desktop computer.'
        : msg === 'encode_failed' ? 'This video could not be converted. Its format may be unsupported — try an MP4 (H.264) file.'
        : 'The export could not finish. Please try again.');
    }
  }

  function cancel() {
    cancelled.current = true;
    ffmpegRef.current?.terminate();
    ffmpegRef.current = null;
    setPhase('idle'); setProgress(0);
  }

  const working = phase === 'loading' || phase === 'encoding' || phase === 'checking';

  return <div className="mx-auto max-w-7xl px-5 py-8 lg:px-10">
    <Button asChild variant="link" className="px-0 text-muted-foreground"><Link to="/dashboard"><ArrowLeft /> Back to dashboard</Link></Button>
    <p className="section-label mt-6">TIKTOK EXPORT · RUNS ON YOUR DEVICE</p>
    <h1 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">Make it TikTok-ready.</h1>
    <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Your video is converted in this browser tab and never uploaded. Presets keep your quality as high as possible, but TikTok re-compresses every upload.</p>

    <div className="mt-6 rounded-lg border border-border bg-card/60 p-4 text-xs leading-5 text-muted-foreground">
      <p className="flex items-center gap-2 font-semibold text-foreground"><AlertTriangle className="h-4 w-4 text-primary" />Before you start</p>
      <p className="mt-1">Up to 200 MB and 60 seconds. Browser encoding is slow (often a few minutes) — keep this tab open until it finishes.
        {' '}{allowance.isPending ? 'Checking your plan…' : premium ? 'Premium: unlimited exports.' : `Free exports left today: ${freeLeft} (720p). Full 1080p costs ${exportCreditCost(30)} credits, or ${exportCreditCost(60)} at 60 fps.`}</p>
    </div>

    <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
      <section className="min-w-0 rounded-xl border border-border bg-card p-5 sm:p-6">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-10 text-center hover:border-primary">
          <FileVideo className="h-8 w-8 text-primary" />
          <span className="mt-3 text-sm font-medium">{file ? file.name : 'Choose a video from your device'}</span>
          <span className="mt-1 text-xs text-muted-foreground">MP4, MOV or WebM · up to 200 MB · 60 seconds</span>
          <input aria-label="Choose a video file" type="file" accept="video/*,.mp4,.mov,.m4v,.webm" className="sr-only" disabled={working} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {error && <p role="alert" className="mt-4 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {working && <div className="mt-5">
          <div className="flex justify-between text-xs text-muted-foreground"><span>{phase === 'loading' ? 'Loading the encoder…' : phase === 'checking' ? 'Confirming your export allowance…' : `Encoding… ${progress}%`}</span><Button variant="ghost" size="sm" onClick={cancel}><X /> Cancel</Button></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="Export progress" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-primary transition-all" style={{ width: `${phase === 'encoding' ? progress : phase === 'checking' ? 100 : 3}%` }} /></div>
        </div>}
        {result && <div className="mt-6">
          <video data-testid="export-preview" controls src={result.url} className="mx-auto max-h-[480px] rounded-lg bg-background" />
          <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {[['Before', info ? fmtBytes(info.size) : '—'], ['After', fmtBytes(result.size)], ['Saved', info ? `${percentSaved(info.size, result.size)}%` : '—'], ['Charged', result.charged]].map(([k, v]) => <div key={k} className="rounded-md border border-border p-3"><p className="text-[10px] tracking-widest text-muted-foreground">{k?.toUpperCase()}</p><p className="mt-1 font-semibold">{v}</p></div>)}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Before: {info?.width}×{info?.height}{info?.fps ? ` · ${info.fps} fps` : ''} → After: {result.width}×{result.height} · {result.fps} fps</p>
          <Button asChild className="mt-4 w-full"><a href={result.url} download={`${file?.name.replace(/\.[^.]+$/, '') ?? 'video'}-tiktok.mp4`}><Download /> Download</a></Button>
        </div>}
      </section>

      <aside className="rounded-xl border border-border bg-card p-6">
        <h2 className="font-semibold">Preset</h2>
        <div className="mt-4 space-y-2">{EXPORT_PRESETS.map((p) => <button key={p.id} type="button" aria-pressed={presetId === p.id} disabled={working} onClick={() => setPresetId(p.id)} className={`w-full rounded-lg border p-3 text-left ${presetId === p.id ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50'}`}><span className="block text-sm font-semibold">{p.label}</span><span className="mt-1 block text-xs text-muted-foreground">{p.description}</span></button>)}</div>
        <h2 className="mt-6 font-semibold">Fit to 9:16</h2>
        <div className="mt-3 grid grid-cols-2 gap-2">{(['pad', 'crop'] as const).map((m) => <button key={m} type="button" aria-pressed={fit === m} disabled={working} onClick={() => setFit(m)} className={`rounded-lg border px-3 py-2 text-sm ${fit === m ? 'border-primary bg-primary/10' : 'border-border'}`}>{m === 'pad' ? 'Pad (black bars)' : 'Crop to fill'}</button>)}</div>
        <dl className="mt-6 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-muted-foreground">Source</dt><dd>{info ? `${info.width}×${info.height} · ${fmtBytes(info.size)} · ${info.duration.toFixed(1)}s` : '—'}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Output</dt><dd>{size.width}×{size.height} · {fps} fps</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Cost</dt><dd>{premium ? 'Unlimited' : useFree ? 'Free (720p)' : `${cost} credits`}</dd></div>
        </dl>
        <Button className="mt-6 w-full" size="lg" disabled={!file || working} onClick={() => void start()}>{working ? <LoaderCircle className="animate-spin" /> : <Play />}{working ? 'Working…' : 'Start export'}</Button>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">The free allowance or credits are confirmed on our server right before your download appears. Nothing is charged if the export fails or you cancel.</p>
      </aside>
    </div>
  </div>;
}
