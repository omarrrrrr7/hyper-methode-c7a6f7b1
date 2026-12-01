import { Link } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useState, useRef, useEffect } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useMutation } from '@tanstack/react-query';
import { confirmCheckout, getMembership, openBillingPortal } from '@/lib/billing.functions';
import { ArrowUpRight, Upload, Film, ScanLine, WandSparkles, SlidersHorizontal, Download, LoaderCircle, Wallet, LayoutDashboard, Settings, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { workspaceQuery } from '@/lib/workspace-query';
import { availableCredits } from '@/lib/video-rules';
import { uploadVideo } from '@/lib/video-upload';
import { toast } from 'sonner';
import { ProcessingJobs } from './ProcessingJobs';

export function Workspace({ view = 'overview', checkoutSession }: { view?: 'overview' | 'videos' | 'credits' | 'settings'; checkoutSession?: string | undefined }) {
  const { data } = useSuspenseQuery(workspaceQuery);
  const cache = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState('');
  const [name, setName] = useState(data.profile.full_name);
  const confirm = useServerFn(confirmCheckout);
  const fetchMembership = useServerFn(getMembership);
  const portal = useServerFn(openBillingPortal);
  const navigate = useNavigate();
  const membership = useQuery({ queryKey: ['membership'], queryFn: () => fetchMembership(), enabled: view === 'credits', staleTime: 30_000 });
  const confirmation = useMutation({
    mutationFn: (sessionId: string) => confirm({ data: { sessionId } }),
    onSuccess: async (result) => {
      if (result.status === 'pending') toast.info('Payment is still processing. Refresh in a moment.');
      else toast.success(result.granted > 0 ? `Payment complete — ${result.granted} credits added.` : 'Payment complete. Welcome aboard.');
      await Promise.all([cache.invalidateQueries({ queryKey: ['workspace'] }), cache.invalidateQueries({ queryKey: ['membership'] })]);
      void navigate({ to: '/credits', search: {}, replace: true });
    },
    onError: () => toast.error('We could not confirm that payment.'),
  });
  useEffect(() => { if (checkoutSession && confirmation.isIdle) confirmation.mutate(checkoutSession); }, [checkoutSession, confirmation]);
  const credits = availableCredits(data.wallet, data.profile.trial_end);
  const days = Math.max(0, Math.ceil((new Date(data.profile.trial_end).getTime() - Date.now()) / 86400000));
  const usedCredits = data.transactions.reduce((total, transaction) => total + (transaction.amount < 0 ? -transaction.amount : 0), 0);
  const hasActiveJobs = data.jobs.some((job) => job.status === 'queued' || job.status === 'processing');
  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = window.setInterval(() => void cache.invalidateQueries({ queryKey: ['workspace'] }), 5000);
    return () => window.clearInterval(timer);
  }, [cache, hasActiveJobs]);

  async function upload(file: File) {
    setBusy(true);
    try {
      await uploadVideo(file, data.profile.id);
      await cache.invalidateQueries({ queryKey: ['workspace'] });
      toast.success('Video uploaded securely.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Upload failed.');
    } finally { setBusy(false); }
  }

  async function openVideo(key: string, download = false) {
    const result = await supabase.storage.from('videos').createSignedUrl(key, 300, download ? { download: true } : {});
    if (result.error) { toast.error(result.error.message); return; }
    if (download) window.open(result.data.signedUrl, '_blank', 'noopener,noreferrer');
    else setPreview(result.data.signedUrl);
  }

  async function removeVideo(id: string, key: string) {
    if (!window.confirm('Permanently delete this video?')) return;
    const removed = await supabase.storage.from('videos').remove([key]);
    if (removed.error) { toast.error(removed.error.message); return; }
    const row = await supabase.from('videos').delete().eq('id', id);
    if (row.error) toast.error(row.error.message);
    await cache.invalidateQueries({ queryKey: ['workspace'] });
    setPreview('');
  }

  return <div className="workspace-shell">
    <aside className="workspace-sidebar"><p className="section-label">WORKSPACE</p><nav className="mt-6 flex flex-col gap-1">
      {([{ to: '/dashboard', label: 'Overview', icon: LayoutDashboard }, { to: '/videos', label: 'My videos', icon: Film }, { to: '/credits', label: 'Credits', icon: Wallet }, { to: '/settings', label: 'Settings', icon: Settings }] as const).map((item) => <Button key={item.to} asChild variant="ghost" className="justify-start"><Link to={item.to}><item.icon />{item.label}</Link></Button>)}
      <div className="my-5 border-t border-border" />{([{ to: '/tiktok-hd', label: 'TikTok HD', icon: SlidersHorizontal }, { to: '/checker', label: 'Checker', icon: ScanLine }, { to: '/enhancer', label: 'Enhancer', icon: WandSparkles }, { to: '/post', label: 'Post', icon: ArrowUpRight }] as const).map((item) => <Button key={item.to} asChild variant="ghost" className="justify-start"><Link to={item.to}><item.icon />{item.label}</Link></Button>)}
    </nav><div className="mt-auto pt-12"><p className="text-sm font-semibold">Free trial · {days} days left</p><p className="mt-2 text-xs text-muted-foreground">{credits} available credits</p><div className="mt-4 h-1 bg-muted"><div className={days > 0 ? 'h-full w-full bg-primary' : 'w-0'} /></div><Button asChild variant="link" className="mt-3 px-0"><Link to="/pricing">View plans <ArrowUpRight /></Link></Button></div></aside>

    <section className="min-w-0 px-5 py-8 lg:px-10"><div className="flex flex-wrap items-center justify-between gap-4"><div><p className="section-label">YOUR CREATIVE WORKSPACE</p><h1 className="mt-3 text-3xl font-bold">{view === 'overview' ? `Welcome${data.profile.full_name ? `, ${data.profile.full_name.split(' ')[0]}` : ''}.` : view === 'videos' ? 'My videos' : view === 'credits' ? 'Credit wallet' : 'Account settings'}</h1><p className="mt-2 text-sm text-muted-foreground">{view === 'overview' ? 'Great quality starts with your original.' : view === 'videos' ? 'Your originals, securely stored.' : view === 'credits' ? 'Every credit, accounted for.' : 'Make this workspace yours.'}</p></div>{(view === 'overview' || view === 'videos') && <Button onClick={() => input.current?.click()} disabled={busy}><Upload />{busy ? 'Uploading…' : 'Upload video'}</Button>}</div>
      <input ref={input} type="file" accept="video/mp4,video/quicktime,.mp4,.mov" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); event.target.value = ''; }} />

      {view === 'overview' && <><div className="mt-9 grid gap-4 sm:grid-cols-3">{[{ label: 'AVAILABLE CREDITS', value: credits, sub: 'Trial + purchased + subscription' }, { label: 'VIDEOS UPLOADED', value: data.videos.length, sub: 'Your private video library' }, { label: 'STORAGE USED', value: `${(data.videos.reduce((sum, video) => sum + video.file_size, 0) / 1048576).toFixed(1)} MB`, sub: '100 MB maximum per upload' }].map((stat) => <div key={stat.label} className="rounded-lg border border-border bg-card p-5"><p className="section-label text-muted-foreground">{stat.label}</p><p className="mt-4 text-3xl font-semibold">{stat.value}</p><p className="mt-2 text-xs text-muted-foreground">{stat.sub}</p></div>)}</div><div className="mt-9 flex items-center justify-between"><h2 className="text-lg font-semibold">Create your next export</h2><span className="section-label text-muted-foreground">THE TOOLKIT</span></div><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{ to: '/tiktok-hd', title: 'TikTok HD', desc: 'Social-ready precision', icon: SlidersHorizontal }, { to: '/checker', title: 'Video checker', desc: 'Inspect every detail', icon: ScanLine }, { to: '/enhancer', title: 'Enhancer', desc: 'Refine your footage', icon: WandSparkles }, { to: '/post', title: 'Post studio', desc: 'Prepare your caption', icon: ArrowUpRight }].map((tool) => <Link key={tool.to} to={tool.to} className="tool-tile"><tool.icon className="h-6 w-6 text-primary" /><ArrowUpRight className="absolute right-4 top-4 h-4 w-4 text-muted-foreground" /><h3 className="mt-8 font-semibold">{tool.title}</h3><p className="mt-1 text-xs text-muted-foreground">{tool.desc}</p></Link>)}</div></>}

      {(view === 'overview' || view === 'videos') && <><div className="mt-9 flex items-center justify-between"><h2 className="text-lg font-semibold">{view === 'overview' ? 'Recent uploads' : 'Video library'}</h2><span className="text-xs text-muted-foreground">MP4 / MOV</span></div>{busy && <p className="mt-4 flex gap-2 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" />Uploading your original…</p>}{data.videos.length === 0 ? <div className="mt-4 flex min-h-48 flex-col items-center justify-center border border-dashed border-border text-center"><Film className="h-8 w-8 text-muted-foreground" /><h3 className="mt-4 font-medium">Your first frame starts here</h3><p className="mt-2 text-sm text-muted-foreground">No videos uploaded yet.</p><Button variant="link" onClick={() => input.current?.click()}>Upload your first video <ArrowUpRight /></Button></div> : <div className="mt-4 divide-y divide-border border-y border-border">{data.videos.map((video) => <div key={video.id} className="flex items-center gap-3 py-4"><Film className="h-5 w-5 shrink-0 text-primary" /><div className="min-w-0 flex-1"><Button variant="link" className="h-auto max-w-full justify-start p-0 text-foreground" onClick={() => void openVideo(video.storage_key)}><span className="truncate">{video.original_filename}</span></Button><p className="mt-1 text-xs text-muted-foreground">{(video.file_size / 1048576).toFixed(1)} MB · {new Date(video.created_at).toLocaleDateString()}</p></div><span className="hidden text-xs text-muted-foreground sm:block">Original</span><Button variant="ghost" size="icon" title="Download original" aria-label={`Download ${video.original_filename}`} onClick={() => void openVideo(video.storage_key, true)}><Download /></Button><Button variant="ghost" size="icon" title="Delete video" aria-label={`Delete ${video.original_filename}`} onClick={() => void removeVideo(video.id, video.storage_key)}><Trash2 /></Button></div>)}</div>}{preview && <video controls src={preview} className="mt-6 aspect-video w-full bg-background" />}</>}

      {(view === 'overview' || view === 'videos') && <ProcessingJobs jobs={data.jobs} videos={data.videos} />}

      {view === 'credits' && <><div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-card p-5"><div><p className="section-label text-muted-foreground">MEMBERSHIP</p><p className="mt-2 font-semibold">{membership.isPending ? 'Checking…' : membership.data?.tier === 'premium' ? `HYPER Premium${membership.data.lifetime ? ' · Lifetime' : ''}` : membership.data?.tier === 'plus' ? 'HYPER Plus' : 'Free trial'}</p>{membership.data?.renews && <p className="mt-1 text-xs text-muted-foreground">Renews {new Date(membership.data.renews).toLocaleDateString()}</p>}</div>{membership.data?.tier === 'free' || membership.data?.lifetime ? <Button asChild variant="outline"><Link to="/pricing">{membership.data?.lifetime ? 'Buy credits' : 'Upgrade'}</Link></Button> : membership.data ? <Button variant="outline" onClick={async () => { try { const r = await portal(); window.location.href = r.url; } catch (error) { toast.error(error instanceof Error ? error.message : 'Billing portal is unavailable right now.'); } }}>Manage subscription</Button> : null}</div><div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[{ label: 'Available', value: credits }, { label: 'Purchased', value: data.wallet.purchased_balance }, { label: 'Subscription', value: data.wallet.subscription_balance }, { label: 'Used', value: usedCredits }].map((stat) => <div key={stat.label} className="rounded-lg border border-border bg-card p-6"><p className="text-sm text-muted-foreground">{stat.label}</p><p className="mt-3 text-4xl font-bold">{stat.value}</p></div>)}</div><h2 className="mt-10 font-semibold">Transactions</h2>{data.transactions.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No credit transactions yet.</p> : data.transactions.map((transaction) => <div key={transaction.id} className="flex items-center justify-between gap-4 border-b border-border py-4 text-sm"><div><span>{transaction.description}</span><p className="mt-1 text-xs text-muted-foreground">{new Date(transaction.created_at).toLocaleString()}</p></div><span className="shrink-0 text-primary">{transaction.amount > 0 ? '+' : ''}{transaction.amount}</span></div>)}<p className="mt-5 text-sm text-muted-foreground">Unused trial credits expire when your trial ends. Purchased and subscription credits are separate.</p></>}

      {view === 'settings' && <form className="mt-8 max-w-md space-y-5" onSubmit={async (event) => { event.preventDefault(); const result = await supabase.from('profiles').update({ full_name: name }).eq('id', data.profile.id); if (result.error) toast.error(result.error.message); else { toast.success('Profile saved.'); await cache.invalidateQueries({ queryKey: ['workspace'] }); } }}><label className="block text-sm">Full name<input className="platform-input mt-2" value={name} maxLength={120} onChange={(event) => setName(event.target.value)} /></label><Button type="submit">Save profile</Button><div className="border-t border-border pt-5"><Button asChild variant="outline"><Link to="/auth">Password recovery</Link></Button></div></form>}
    </section>
  </div>;
}
