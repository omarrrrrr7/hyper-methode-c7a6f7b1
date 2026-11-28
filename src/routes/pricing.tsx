import { createFileRoute, Link } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const Route = createFileRoute('/pricing')({
  head: () => ({ meta: [
    { title: 'Pricing — HYPER METHODE' },
    { name: 'description', content: 'Start with a 7-day HYPER METHODE trial and 100 free credits.' },
    { property: 'og:title', content: 'Pricing — HYPER METHODE' },
    { property: 'og:description', content: 'Explore the HYPER METHODE free trial and upcoming creator plans.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Pricing,
});

const plans = [
  { name: 'Free trial', price: '7 days', detail: '100 credits included', features: ['Private video library', 'Basic browser checker', 'MP4 and MOV up to 100 MB'], available: true },
  { name: 'Pro Monthly', price: 'Coming soon', detail: 'Recurring creator credits', features: ['TikTok HD Optimizer', 'Advanced Checker', 'Standard Enhancer'], available: false },
  { name: 'Premium Yearly', price: 'Coming soon', detail: 'Annual creator plan', features: ['All optimization tools', 'Advanced enhancement', 'Priority processing'], available: false },
];

function Pricing() {
  return <div className="mx-auto max-w-6xl px-6 py-20">
    <div className="text-center"><p className="section-label">SIMPLE, TRANSPARENT ACCESS</p><h1 className="mt-4 font-display text-4xl font-extrabold sm:text-5xl">Start with your original.</h1><p className="mx-auto mt-5 max-w-2xl text-sm leading-6 text-muted-foreground">Try the private workspace for seven days. Paid plans and processing credits will only become purchasable after checkout and the processing service are connected.</p></div>
    <div className="mt-12 grid gap-5 md:grid-cols-3">{plans.map((plan) => <section key={plan.name} className="rounded-xl border border-border bg-card p-7"><p className="section-label text-primary">{plan.name}</p><h2 className="mt-5 font-display text-2xl font-bold">{plan.price}</h2><p className="mt-2 text-sm text-muted-foreground">{plan.detail}</p><ul className="mt-7 space-y-4">{plan.features.map((feature) => <li key={feature} className="flex gap-3 text-sm"><Check className="h-4 w-4 shrink-0 text-primary" />{feature}</li>)}</ul>{plan.available ? <Button asChild className="mt-8 w-full"><Link to="/auth">Start free</Link></Button> : <Button className="mt-8 w-full" disabled>Not yet available</Button>}</section>)}</div>
    <p className="mt-8 text-center text-xs text-muted-foreground">No automatic charges. No payment details are collected on this page.</p>
  </div>;
}
