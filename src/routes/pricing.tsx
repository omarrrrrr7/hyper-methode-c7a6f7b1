import { useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { createCheckout } from '@/lib/billing.functions';
import type { CheckoutPlan } from '@/lib/billing-plans';
import { Check, Coins, LoaderCircle, LockKeyhole, Plus, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TRIAL_CREDITS } from '@/lib/video-rules';
import { PROCESSING_CREDIT_COSTS } from '@/lib/tool-rules';

export const Route = createFileRoute('/pricing')({
  head: () => ({ meta: [
    { title: 'Premium, Plus & Credits — HYPER METHODE' },
    { name: 'description', content: `Start with ${TRIAL_CREDITS} free credits, then choose HYPER METHODE Premium, Plus, or a credit top-up.` },
    { property: 'og:title', content: 'Premium, Plus & Credits — HYPER METHODE' },
    { property: 'og:description', content: 'Choose unlimited Premium, weekly Plus credits, or credits that never expire.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Pricing,
});

type Tab = 'premium' | 'plus' | 'credits';
type Plan = { id: string; label: string; price: string; suffix: string; note: string; renewal: string; badge?: string };

const plans: Record<'premium' | 'plus', Plan[]> = {
  premium: [
    { id: 'monthly', label: 'Monthly', price: '$9.99', suffix: '/ month', note: 'Billed every 30 days', renewal: '$9.99 every 30 days' },
    { id: 'quarterly', label: 'Quarterly', price: '$8.33', suffix: '/ month', note: '$24.99 every 90 days · save $4.98', renewal: '$24.99 every 90 days', badge: 'Best value' },
    { id: 'lifetime', label: 'Lifetime', price: '$99.99', suffix: ' once', note: 'Premium forever · one payment', renewal: 'No renewal' },
  ],
  plus: [
    { id: 'monthly', label: 'Monthly', price: '$4.99', suffix: '/ month', note: 'Billed every 30 days', renewal: '$4.99 every 30 days' },
    { id: 'quarterly', label: 'Quarterly', price: '$4.17', suffix: '/ month', note: '$12.49 every 90 days · save $2.48', renewal: '$12.49 every 90 days', badge: 'Best value' },
  ],
};

const creditAmounts = [5, 10, 15, 20, 30];
const processingRates = [
  { label: '4K processing', credits: PROCESSING_CREDIT_COSTS.fourK },
  { label: 'HD processing', credits: PROCESSING_CREDIT_COSTS.hd },
  { label: '60 fps processing', credits: PROCESSING_CREDIT_COSTS.fps60 },
  { label: '120 fps processing', credits: PROCESSING_CREDIT_COSTS.fps120 },
];

const tabs = [
  { id: 'premium' as const, label: 'Premium', sub: 'Unlimited', icon: Zap },
  { id: 'plus' as const, label: 'Plus', sub: '100 / week', icon: Plus },
  { id: 'credits' as const, label: 'Credits', sub: 'Top up anytime', icon: Coins },
];

function Pricing() {
  const [tab, setTab] = useState<Tab>('premium');
  const [selectedPlans, setSelectedPlans] = useState({ premium: 'quarterly', plus: 'quarterly' });
  const [creditAmount, setCreditAmount] = useState(10);
  const selectedPlan = tab === 'credits' ? null : plans[tab].find((plan) => plan.id === selectedPlans[tab]) ?? plans[tab][0];
  const credits = creditAmount * 20;
  const startCheckout = useServerFn(createCheckout);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  async function checkout() {
    const plan = (tab === 'credits' ? 'credits' : `${tab}_${selectedPlan?.id}`) as CheckoutPlan;
    setBusy(true);
    try {
      const { url } = await startCheckout({ data: tab === 'credits' ? { plan, dollars: creditAmount } : { plan } });
      window.location.href = url;
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (/unauthori|sign in|auth/i.test(message)) { toast.info('Sign in to continue to checkout.'); void navigate({ to: '/auth' }); }
      else toast.error('Checkout could not be started. Please try again.');
      setBusy(false);
    }
  }

  return <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
    <div className="flex flex-col justify-between gap-6 border-b border-border pb-8 md:flex-row md:items-end">
      <div><p className="section-label text-primary">HYPER METHODE ACCESS</p><h1 className="mt-4 font-display text-5xl font-extrabold sm:text-6xl">Premium</h1></div>
      <p className="max-w-xl text-sm leading-6 text-muted-foreground">Go unlimited with Premium, get 100 credits a week with Plus, or buy credits for any amount.</p>
    </div>

    <div className="mt-7 flex items-center justify-between gap-4 rounded-lg border border-border bg-card/50 px-5 py-4 text-sm">
      <span>Try the workspace first: <strong>7 days + {TRIAL_CREDITS} free credits</strong></span>
      <Button asChild variant="link" className="shrink-0"><Link to="/auth">Start free</Link></Button>
    </div>

    <div role="tablist" aria-label="Payment options" className="mt-8 grid grid-cols-3 border-b border-border">
      {tabs.map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)} className={`relative flex min-w-0 items-center justify-center gap-3 px-2 py-5 text-left transition-colors sm:justify-start sm:px-5 ${tab === item.id ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
        <item.icon className={`hidden h-5 w-5 shrink-0 sm:block ${tab === item.id ? 'text-primary' : ''}`} />
        <span className="min-w-0"><strong className="block truncate text-sm sm:text-base">{item.label}</strong><span className="mt-1 block truncate text-xs text-muted-foreground">{item.sub}</span></span>
        {tab === item.id && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-primary shadow-glow" />}
      </button>)}
    </div>

    {tab !== 'credits' && <div className={`mt-8 grid gap-4 ${tab === 'premium' ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
      {plans[tab].map((plan) => {
        const selected = selectedPlans[tab] === plan.id;
        return <button key={plan.id} type="button" aria-pressed={selected} onClick={() => setSelectedPlans((current) => ({ ...current, [tab]: plan.id }))} className={`relative rounded-xl border p-6 text-left transition-colors ${selected ? 'border-primary bg-primary/5 shadow-glow' : 'border-border bg-card hover:border-primary/50'}`}>
          {plan.badge && <span className="absolute right-4 top-0 -translate-y-1/2 rounded-full bg-primary px-3 py-1 text-[10px] font-bold text-primary-foreground">{plan.badge}</span>}
          <span className="block text-sm font-semibold">{plan.label}</span>
          <span className="mt-4 block"><strong className="font-display text-4xl font-extrabold">{plan.price}</strong><span className="text-sm text-muted-foreground">{plan.suffix}</span></span>
          <span className="mt-3 block text-xs leading-5 text-muted-foreground">{plan.note}</span>
        </button>;
      })}
    </div>}

    <div className="mt-5 grid overflow-hidden rounded-xl border border-border bg-card lg:grid-cols-[1.35fr_0.85fr]">
      <section className="p-6 sm:p-9">
        {tab === 'premium' && <>
          <p className="section-label text-primary">HYPER METHODE PREMIUM</p><h2 className="mt-5 font-display text-3xl font-extrabold">Every video, unlimited</h2><p className="mt-3 text-sm text-muted-foreground">No credits charged on Premium processing. Any setting up to 4K · 120 FPS.</p>
          <FeatureList items={['Unlimited processing once the export service is connected', '4K and 120 FPS processing options', 'Every creator tool in one private workspace']} />
        </>}
        {tab === 'plus' && <>
          <p className="section-label text-primary">HYPER METHODE PLUS</p><h2 className="mt-5 font-display text-3xl font-extrabold">100 credits every Monday</h2><p className="mt-3 text-sm text-muted-foreground">For creators who post every week. Cancel anytime.</p>
          <FeatureList items={['100 subscription credits every Monday', 'Credits arrive after each successful renewal', 'Unused purchased credits stay separate']} />
        </>}
        {tab === 'credits' && <>
          <p className="section-label text-primary">HYPER METHODE CREDITS</p><h2 className="mt-5 font-display text-3xl font-extrabold">Credits that never expire</h2><p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">Top up any whole-dollar amount. Purchased credits are used after your trial and subscription credits.</p>
          <div className="mt-7 grid grid-cols-3 gap-3 sm:grid-cols-5">{creditAmounts.map((amount) => <button key={amount} type="button" aria-pressed={creditAmount === amount} onClick={() => setCreditAmount(amount)} className={`rounded-lg border px-2 py-4 text-center ${creditAmount === amount ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/50'}`}><strong className="block text-lg">${amount}</strong><span className="mt-1 block text-[11px] text-muted-foreground">{amount * 20} credits</span></button>)}</div>
          <div className="mt-8"><div className="flex items-center justify-between gap-4 text-sm"><label htmlFor="credit-amount">Or pick any whole-dollar amount</label><span className="text-xs text-muted-foreground">$5 – $100</span></div><div className="mt-4 flex items-center gap-5"><input id="credit-amount" aria-label="Credit top-up amount in dollars" className="min-w-0 flex-1 accent-primary" type="range" min="5" max="100" step="1" value={creditAmount} onChange={(event) => setCreditAmount(Number(event.target.value))} /><input aria-label="Custom dollar amount" className="platform-input w-24" type="number" min="5" max="100" step="1" value={creditAmount} onChange={(event) => setCreditAmount(Math.max(5, Math.min(100, Math.round(Number(event.target.value) || 5))))} /></div></div>
          <p className="mt-8 font-display text-5xl font-extrabold">{credits}{' '}<span className="ml-3 font-sans text-base font-normal text-muted-foreground">credits for ${creditAmount}</span></p><p className="mt-3 text-xs text-muted-foreground">20 credits per $1 · never expire</p>
        </>}
      </section>

      <aside className="border-t border-border bg-background/40 p-6 sm:p-9 lg:border-l lg:border-t-0">
        <p className="section-label text-muted-foreground">SUMMARY</p>
        <div className="mt-7 space-y-5 text-sm"><div className="flex justify-between gap-4"><span className="text-muted-foreground">Plan</span><strong className="text-right">{tab === 'credits' ? 'HYPER Credits' : `HYPER ${tab === 'premium' ? 'Premium' : 'Plus'} · ${selectedPlan?.label}`}</strong></div><div className="flex justify-between gap-4"><span className="text-muted-foreground">{tab === 'credits' ? 'Credits' : 'Then'}</span><strong className="text-right">{tab === 'credits' ? credits : selectedPlan?.renewal}</strong></div>{tab === 'credits' && <div className="flex justify-between gap-4"><span className="text-muted-foreground">Expires</span><strong>Never</strong></div>}</div>
        <div className="mt-8 flex items-end justify-between gap-4 border-t border-border pt-7"><span className="text-sm font-semibold">Due today</span><strong className="font-display text-4xl font-extrabold">{tab === 'credits' ? `$${creditAmount}` : selectedPlan?.id === 'quarterly' ? (tab === 'premium' ? '$24.99' : '$12.49') : selectedPlan?.price}</strong></div>
        <Button className="mt-8 w-full" size="lg" disabled={busy} onClick={() => void checkout()}>{busy ? <LoaderCircle className="animate-spin" /> : <LockKeyhole />}{busy ? 'Opening checkout…' : 'Continue to secure checkout'}</Button>
        <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">Secure payment by Stripe. {tab === 'credits' ? 'Credits are added as soon as payment completes.' : selectedPlan?.id === 'lifetime' ? 'One payment, no renewal.' : 'Cancel anytime from your credit wallet.'}</p>
      </aside>
    </div>

    <section className="mx-auto mt-12 max-w-3xl rounded-xl border border-border bg-card p-7"><p className="section-label text-center text-primary">PROCESSING CREDIT RATES</p><div className="mt-6 grid gap-3 sm:grid-cols-2">{processingRates.map((rate) => <div key={rate.label} className="flex items-center justify-between rounded-lg border border-border px-4 py-3 text-sm"><span>{rate.label}</span><strong>{rate.credits} credits</strong></div>)}</div><p className="mt-5 text-center text-xs leading-5 text-muted-foreground">Resolution and frame-rate charges add together. No credits are deducted while processing is unavailable.</p></section>
  </div>;
}

function FeatureList({ items }: { items: string[] }) {
  return <ul className="mt-8 space-y-4 border-t border-border pt-7">{items.map((item) => <li key={item} className="flex gap-3 text-sm"><Check className="h-4 w-4 shrink-0 text-primary" />{item}</li>)}</ul>;
}
