import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Cpu, Download, Laptop, LockKeyhole } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { deactivateDevice, getDesktopAccess } from '@/lib/account.functions';

const accessQuery = queryOptions({ queryKey: ['desktop-access'], queryFn: () => getDesktopAccess() });

export const Route = createFileRoute('/_authenticated/download')({
  loader: ({ context }) => context.queryClient.ensureQueryData(accessQuery),
  head: () => ({ meta: [
    { title: 'Desktop app — HYPER METHODE' },
    { name: 'description', content: 'Download the HYPER METHODE desktop app. AI upscaling runs on your own computer.' },
    { property: 'og:title', content: 'Desktop app — HYPER METHODE' },
    { property: 'og:description', content: 'AI upscaling that runs on your own computer.' },
  ] }),
  component: DownloadPage,
  errorComponent: () => <p className="p-10 text-sm text-destructive">The download page could not load. Please refresh.</p>,
  notFoundComponent: () => <p className="p-10 text-sm">Not found.</p>,
});

function DownloadPage() {
  const { data } = useSuspenseQuery(accessQuery);
  const cache = useQueryClient();
  const deactivate = useServerFn(deactivateDevice);
  const m = useMutation({ mutationFn: (id: string) => deactivate({ data: { id } }), onSuccess: () => { toast.success('Device deactivated.'); void cache.invalidateQueries({ queryKey: ['desktop-access'] }); }, onError: () => toast.error('Could not deactivate that device.') });
  const active = data.devices.filter((d) => d.active).length;
  return <div className="mx-auto max-w-4xl px-6 py-14">
    <p className="section-label">DESKTOP APP</p>
    <h1 className="mt-3 font-display text-4xl font-extrabold">AI upscaling, on your own computer.</h1>
    <p className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">The HYPER METHODE desktop app runs AI upscaling locally on your computer's graphics card. Your video never leaves your machine, and speed depends on your hardware.</p>
    <div className="mt-8 rounded-xl border border-border bg-card p-6">
      {data.allowed ? <>
        <div className="flex items-center gap-3"><Cpu className="h-6 w-6 text-primary" /><div><p className="font-semibold">Windows · version {data.version}</p><p className="text-xs text-muted-foreground">Included with your {data.tier === 'premium' ? 'Premium' : 'Plus'} plan</p></div></div>
        {data.downloadUrl
          ? <Button asChild className="mt-5"><a href={data.downloadUrl} rel="noopener noreferrer"><Download /> Download for Windows</a></Button>
          : <p className="mt-5 text-sm text-muted-foreground">The Windows download is coming soon.</p>}
      </> : <>
        <div className="flex items-center gap-3"><LockKeyhole className="h-6 w-6 text-primary" /><p className="font-semibold">The desktop app is included with Premium and Plus.</p></div>
        <Button asChild className="mt-5"><Link to="/pricing">See plans</Link></Button>
      </>}
    </div>
    <h2 className="mt-10 text-lg font-semibold">Your devices <span className="text-sm font-normal text-muted-foreground">({active} of {data.maxDevices} active)</span></h2>
    {data.devices.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No devices activated yet. Sign in inside the desktop app to activate one.</p>
      : <ul className="mt-3 divide-y divide-border border-y border-border">{data.devices.map((d) => <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-4"><div className="min-w-0"><p className="flex items-center gap-2 truncate text-sm font-medium"><Laptop className="h-4 w-4 shrink-0 text-primary" />{d.name}</p><p className="mt-1 text-xs text-muted-foreground">{d.active ? 'Active' : 'Inactive'} · last seen {new Date(d.last_seen).toLocaleString()}</p></div>{d.active && <Button variant="outline" size="sm" disabled={m.isPending} onClick={() => m.mutate(d.id)}>Deactivate</Button>}</li>)}</ul>}
  </div>;
}
