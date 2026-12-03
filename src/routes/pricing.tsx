import { useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Check, Coins, ExternalLink, LoaderCircle, LockKeyhole, Plus, Zap } from 'lucide-react';
import { createCheckout } from '@/lib/billing.functions';
import { CREDIT_PACKS, EXPORT_LIMITS, PLUS_WEEKLY_CREDITS, POLAR_PLANS, exportCreditCost, type PolarPlan } from '@/lib/plans';
import { Button } from '@/components/ui/button';
import { TRIAL_CREDITS } from '@/lib/video-rules';
import { supabase } from '@/integrations/supabase/client';

export const Route = createFileRoute('/pricing')({
  head: () => ({ meta: [
    { title: 'Premium, Plus & Credits — HYPER METHODE' },
    { name: 'description', content: `Start free with ${EXPORT_LIMITS.freeExportsPerDay} exports a day, then choose Premium, Plus, or a credit pack.` },
    { property: 'og:title', content: 'Premium, Plus & Credits — HYPER METHODE' },
    { property: 'og:description', content: 'Unlimited browser exports with Premium, weekly credits with Plus, or credit packs that never expire.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Pricing,
});

type Tab = 'premium' | 'plus' | 'credits';
const options: Record<Tab, { id: PolarPlan; name: string; price: string; note: string; badge?: string }[]> = {
  premium: [
    { id: 'premium_monthly', name: 'Monthly', price: '$9.99', note: 'Billed every month' },
    { id: 'premium_quarterly', name: 'Quarterly', price: '$24.99', note: 'Every 3 months · save $4.98', badge: 'Best value' },
    { id: 'premium_lifetime', name: 'Lifetime', price: '$99.99', note: 'One payment, no renewal' },
  ],
  plus: [
    { id: 'plus_monthly', name: 'Monthly', price: '$4.99', note: 'Billed every month' },
    { id: 'plus_quarterly', name: 'Quarterly', price: '$12.49', note: 'Every 3 months · save $2.48', badge: 'Best value' },
  ],
  credits: CREDIT_PACKS.map((id) => ({ id, name: POLAR_PLANS[id].label, price: POLAR_PLANS[id].price, note: 'Never expires' })),
};
const tabs = [
  { id: 'premium' as const, label: 'Premium', sub: 'Unlimited', icon: Zap },
  { id: 'plus' as const, label: 'Plus', sub: `${PLUS_WEEKLY_CREDITS} / week`, icon: Plus },
  { id: 'credits' as const, label: 'Credits', sub: 'From $5', icon: Coins },
];
const features: Record<Tab, string[]> = {
  premium: ['Unlimited TikTok exports in your browser', 'Full 1080×1920, up to 60 fps', 'Desktop app access (AI upscaling on your own computer)'],
  plus: [`${PLUS_WEEKLY_CREDITS} credits every week while subscribed`, `Exports cost ${exportCreditCost(30)} credits (${exportCreditCost(60)} at 60 fps)`, 'Desktop app access (AI upscaling on your own computer)'],
  credits: ['Credits never expire', `Each 1080p export costs ${exportCreditCost(30)} credits (${exportCreditCost(60)} at 60 fps)`, 'Use alongside a free account or Plus'],
};

function Pricing() {
  const [tab, setTab] = useState<Tab>('premium');
  const [selected, setSelected] = useState<Record<Tab, PolarPlan>>({ premium: 'premium_quarterly', plus: 'plus_quarterly', credits: 'credits_200' });
  const [busy, setBusy] = useState(false);
  const [fallbackUrl, setFallbackUrl] = useState('');
  const startCheckout = useServerFn(createCheckout);
  const navigate = useNavigate();
  const plan = POLAR_PLANS[selected[tab]];

  async function checkout() {
    setFallbackUrl('');
    const { data } = await supabase.auth.getSession();
    if (!data.session) { toast.info('Sign in to continue to checkout.'); void navigate({ to: '/auth' }); return; }
    setBusy(true);
    try {
      const res = await startCheckout({ data: { plan: selected[tab] } });
      if (!res.url) { toast.error(res.error ?? 'Checkout could not be started.'); return; }
      const win = window.open(res.url, '_blank');
      if (win) win.opener = null; else setFallbackUrl(res.url);
    } catch {
      toast.error('Checkout could not be started. Please try again.');
    } finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
    <div className="flex flex-col justify-between gap-6 border-b border-border pb-8 md:flex-row md:items-end">
      <div><p className="section-label text-primary">HYPER METHODE ACCESS</p><h1 className="mt-4 font-display text-5xl font-extrabold sm:text-6xl">Pricing</h1></div>
      <p className="max-w-xl text-sm leading-6 text-muted-foreground">Free: {EXPORT_LIMITS.freeExportsPerDay} exports a day at 720p. Go unlimited with Premium, get {PLUS_WEEKLY_CREDITS} credits a week with Plus, or buy a credit pack.</p>
    </div>
    <div className="mt-7 flex items-center justify-between gap-4 rounded-lg border border-border bg-card/50 px-5 py-4 text-sm">
      <span>New accounts also get <strong>7 days + {TRIAL_CREDITS} trial credits</strong></span>
      <Button asChild variant="link" className="shrink-0"><Link to="/auth">Start free</Link></Button>
    </div>

    <div role="tablist" aria-label="Payment options" className="mt-8 grid grid-cols-3 border-b border-border">
      {tabs.map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)} className={`relative flex min-w-0 items-center justify-center gap-3 px-2 py-5 sm:justify-start sm:px-5 ${tab === item.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
        <item.icon className={`hidden h-5 w-5 shrink-0 sm:block ${tab === item.id ? 'text-primary' : ''}`} />
        <span className="min-w-0 text-left"><strong className="block truncate text-sm sm:text-base">{item.label}</strong><span className="mt-1 block truncate text-xs text-muted-foreground">{item.sub}</span></span>
        {tab === item.id && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary shadow-glow" />}
      </button>)}
    </div>

    <div className={`mt-8 grid gap-4 ${options[tab].length >= 4 ? 'sm:grid-cols-2 lg:grid-cols-4' : options[tab].length === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
      {options[tab].map((o) => <button key={o.id} type="button" aria-pressed={selected[tab] === o.id} onClick={() => setSelected((c) => ({ ...c, [tab]: o.id }))} className={`relative rounded-xl border p-6 text-left ${selected[tab] === o.id ? 'border-primary bg-primary/5 shadow-glow' : 'border-border bg-card hover:border-primary/50'}`}>
        {o.badge && <span className="absolute right-4 top-0 -translate-y-1/2 rounded-full bg-primary px-3 py-1 text-[10px] font-bold text-primary-foreground">{o.badge}</span>}
        <span className="block text-sm font-semibold">{o.name}</span>
        <strong className="mt-4 block font-display text-4xl font-extrabold">{o.price}</strong>
        <span className="mt-3 block text-xs text-muted-foreground">{o.note}</span>
      </button>)}
    </div>

    <div className="mt-5 grid overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[1.35fr_0.85fr]">
      <section className="p-6 sm:p-9">
        <p className="section-label text-primary">HYPER METHODE {tab.toUpperCase()}</p>
        <ul className="mt-6 space-y-4">{features[tab].map((f) => <li key={f} className="flex gap-3 text-sm"><Check className="h-4 w-4 shrink-0 text-primary" />{f}</li>)}</ul>
        <p className="mt-6 text-xs leading-5 text-muted-foreground">Exports keep your quality as high as possible; TikTok re-compresses every upload.</p>
      </section>
      <aside className="border-t border-border bg-background/40 p-6 sm:p-9 lg:border-l lg:border-t-0">
        <p className="section-label text-muted-foreground">SUMMARY</p>
        <div className="mt-6 flex justify-between gap-4 text-sm"><span className="text-muted-foreground">Plan</span><strong className="text-right">{plan.label}</strong></div>
        <div className="mt-6 flex items-end justify-between gap-4 border-t border-border pt-6"><span className="text-sm font-semibold">Price</span><strong className="font-display text-2xl font-extrabold">{plan.price}</strong></div>
        <Button className="mt-8 w-full" size="lg" disabled={busy} onClick={() => void checkout()}>{busy ? <LoaderCircle className="animate-spin" /> : <LockKeyhole />}{busy ? 'Opening checkout…' : 'Continue to secure checkout'}</Button>
        {fallbackUrl && <Button asChild variant="outline" className="mt-3 w-full"><a href={fallbackUrl} target="_blank" rel="noopener noreferrer"><ExternalLink /> Open checkout</a></Button>}
        <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">Checkout opens in a new tab. Payments are handled by Polar, our merchant of record. Test mode only — no real charges.</p>
      </aside>
    </div>
  </div>;
}
