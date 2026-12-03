import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowRight, Check, Film, ScanLine, SlidersHorizontal, WandSparkles } from 'lucide-react';
import { LogoMark } from '../components/brand/Logo';
import { Button } from '@/components/ui/button';
import { TRIAL_CREDITS } from '@/lib/video-rules';

export const Route = createFileRoute('/')({
  head: () => ({ meta: [
    { title: 'HYPER METHODE — Video Quality. Redefined.' },
    { name: 'description', content: 'Prepare, inspect, and refine your videos in one private creator workspace.' },
    { property: 'og:title', content: 'HYPER METHODE — Video Quality. Redefined.' },
    { property: 'og:description', content: 'Share the quality you created with a precision-focused video workspace.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
  ] }),
  component: Index,
});

const tools = [
  { to: '/tiktok-hd', title: 'TikTok Export', description: 'Convert to a 1080×1920 H.264 MP4 right in your browser, no upload.', icon: SlidersHorizontal },
  { to: '/checker', title: 'Advanced Video Checker', description: 'Inspect real metadata and download a technical browser report.', icon: ScanLine },
  { to: '/enhancer', title: 'Professional Video Enhancer', description: 'Compare your original with live color adjustments.', icon: WandSparkles },
  { to: '/post', title: 'Social Post Studio', description: 'Prepare your video and caption for every vertical platform.', icon: Film },
] as const;

const faqs = [
  { q: 'Which files can I upload?', a: 'Your private library accepts MP4 and MOV files up to 100 MB each.' },
  { q: 'What does the free trial include?', a: `New eligible accounts receive seven days and ${TRIAL_CREDITS} trial credits, with private uploads and basic browser inspection.` },
  { q: 'Can HYPER METHODE prevent social platform compression?', a: 'No. Export settings can improve compatibility, but no tool can guarantee unchanged quality after a platform processes your upload.' },
  { q: 'Where is my video converted?', a: 'TikTok exports run inside your own browser tab — your video is not uploaded for conversion. Presets keep your quality as high as possible, but TikTok re-compresses every upload. AI upscaling is offered only in the separate desktop app, which runs on your own computer.' },
];

function Index() {
  return <>
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 py-20 lg:grid-cols-[1.1fr_0.9fr] lg:py-28">
        <div>
          <div className="flex items-center gap-3"><LogoMark className="h-9 w-9 drop-shadow-glow" /><p className="section-label">VIDEO QUALITY. REDEFINED.</p></div>
          <h1 className="mt-8 max-w-3xl font-display text-4xl font-extrabold leading-[1.12] sm:text-6xl">Share the quality <span className="text-gradient">you created.</span></h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground">Prepare, optimize, and enhance your videos with precision. Get more control over your video quality before sharing it with the world.</p>
          <div className="mt-9 flex flex-wrap gap-3"><Button asChild size="lg"><Link to="/auth">Start free <ArrowRight /></Link></Button><Button asChild size="lg" variant="outline"><a href="#tools">Explore tools</a></Button></div>
          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-xs text-muted-foreground"><span className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" />7-day trial</span><span className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" />{TRIAL_CREDITS} free credits</span><span className="flex items-center gap-2"><Check className="h-4 w-4 text-primary" />Private originals</span></div>
        </div>
        <div className="hero-console" aria-label="Video workspace preview">
          <div className="flex items-center justify-between border-b border-border px-5 py-4"><span className="section-label">ORIGINAL ANALYSIS</span><span className="h-2 w-2 rounded-full bg-primary shadow-glow" /></div>
          <div className="p-5 sm:p-7"><div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg border border-border bg-background"><div className="absolute inset-0 bg-hero-glow" /><LogoMark className="relative h-20 w-20 drop-shadow-glow" /><span className="absolute bottom-4 left-4 font-display text-[10px] tracking-widest text-muted-foreground">YOUR ORIGINAL. PRESERVED.</span></div><div className="mt-6 grid grid-cols-3 gap-3">{[['FORMAT', 'MP4 / MOV'], ['LIBRARY', 'PRIVATE'], ['CONTROL', 'YOURS']].map(([label, value]) => <div key={label} className="rounded-md border border-border p-3"><p className="text-[9px] tracking-widest text-muted-foreground">{label}</p><p className="mt-2 font-display text-[10px] font-bold sm:text-xs">{value}</p></div>)}</div></div>
        </div>
      </div>
    </section>

    <section id="tools" className="mx-auto max-w-7xl px-6 py-16">
      <p className="section-label">THE CREATOR TOOLKIT</p><div className="mt-4 flex flex-wrap items-end justify-between gap-5"><h2 className="font-display text-3xl font-extrabold">One workspace. Every detail.</h2><p className="max-w-lg text-sm leading-6 text-muted-foreground">Technical compatibility and subjective visual quality are different. HYPER METHODE keeps those decisions clear.</p></div>
      <div className="mt-9 grid gap-4 sm:grid-cols-2">{tools.map((tool, index) => <Link key={tool.to} to={tool.to} className="group rounded-xl border border-border bg-card p-7 transition-colors hover:border-primary"><div className="flex items-start justify-between"><tool.icon className="h-7 w-7 text-primary" /><span className="font-display text-xs text-muted-foreground">0{index + 1}</span></div><h3 className="mt-10 font-display text-lg font-bold">{tool.title}</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">{tool.description}</p><span className="mt-6 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary">Open tool <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span></Link>)}</div>
    </section>

    <section className="border-y border-border bg-card/50"><div className="mx-auto grid max-w-7xl gap-10 px-6 py-20 lg:grid-cols-2"><div><p className="section-label">HOW IT WORKS</p><h2 className="mt-4 font-display text-3xl font-extrabold">From original to intentional.</h2><p className="mt-5 max-w-md text-sm leading-6 text-muted-foreground">Start with a secure original, inspect what your browser can verify, then prepare the right settings for your destination.</p></div><ol className="space-y-6">{['Upload your video.', 'Analyze your video.', 'Pick a TikTok preset.', 'Export in your browser and download.'].map((step, index) => <li key={step} className="flex items-center gap-5 border-b border-border pb-5"><span className="font-display text-sm text-primary">0{index + 1}</span><span className="text-sm font-medium">{step}</span></li>)}</ol></div></section>

    <section className="mx-auto grid max-w-7xl gap-10 px-6 py-20 lg:grid-cols-[0.8fr_1.2fr]"><div><p className="section-label">QUESTIONS, ANSWERED</p><h2 className="mt-4 font-display text-3xl font-extrabold">Clarity before export.</h2><Button asChild variant="outline" className="mt-7"><Link to="/pricing">View pricing</Link></Button></div><div>{faqs.map((faq) => <details key={faq.q} className="border-b border-border py-5"><summary className="cursor-pointer text-sm font-semibold">{faq.q}</summary><p className="mt-3 text-sm leading-6 text-muted-foreground">{faq.a}</p></details>)}</div></section>
  </>;
}
