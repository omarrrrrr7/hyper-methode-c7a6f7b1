import { createFileRoute, Link } from "@tanstack/react-router";
import { LogoMark } from "../components/brand/Logo";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "HYPER METHODE — Video Quality. Redefined." },
      { name: "description", content: "HYPER METHODE upgrades every frame of your video to crisp, premium quality." },
      { property: "og:title", content: "HYPER METHODE — Video Quality. Redefined." },
      { property: "og:description", content: "HYPER METHODE upgrades every frame of your video to crisp, premium quality." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  { n: "01", t: "Upscale to 4K", d: "Sharpen low-resolution footage into clean, detailed frames." },
  { n: "02", t: "Remove noise", d: "Strip grain and compression artifacts without losing texture." },
  { n: "03", t: "Smooth motion", d: "Fill in frames for fluid, high-frame-rate playback." },
];

function Index() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-hero-glow" />
        <div className="relative mx-auto flex max-w-6xl flex-col items-center px-6 py-28 text-center sm:py-36">
          <LogoMark className="mb-10 h-20 w-20 drop-shadow-glow" />
          <h1 className="font-display text-5xl font-extrabold tracking-[0.12em] sm:text-7xl">
            HYPER <span className="text-gradient">METHODE</span>
          </h1>
          <p className="mt-6 text-sm font-bold tracking-[0.5em] text-muted-foreground sm:text-base">
            VIDEO QUALITY. REDEFINED.
          </p>
          <div className="mt-12 flex flex-wrap justify-center gap-4">
            <Link to="/dashboard" className="rounded-full bg-primary px-8 py-3 text-sm font-bold uppercase tracking-[0.2em] text-primary-foreground shadow-glow hover:bg-primary/90">
              Open dashboard
            </Link>
            <a href="#features" className="rounded-full border border-border px-8 py-3 text-sm font-bold uppercase tracking-[0.2em] hover:border-primary">
              Explore
            </a>
          </div>
        </div>
      </section>
      <section id="features" className="mx-auto grid max-w-6xl gap-px overflow-hidden rounded-2xl border border-border bg-border px-0 sm:grid-cols-3">
        {features.map((f) => (
          <div key={f.n} className="bg-card p-10">
            <p className="font-display text-sm font-extrabold text-primary">{f.n}</p>
            <h2 className="mt-4 font-display text-xl font-extrabold uppercase tracking-wider">{f.t}</h2>
            <p className="mt-3 text-sm text-muted-foreground">{f.d}</p>
          </div>
        ))}
      </section>
      <div className="h-24" />
    </>
  );
}
