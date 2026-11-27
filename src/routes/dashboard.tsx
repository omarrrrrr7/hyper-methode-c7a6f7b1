import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — HYPER METHODE" },
      { name: "description", content: "Your HYPER METHODE dashboard: track video enhancement projects." },
      { property: "og:title", content: "Dashboard — HYPER METHODE" },
      { property: "og:description", content: "Your HYPER METHODE dashboard: track video enhancement projects." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

const stats = [
  { k: "Videos enhanced", v: "128" },
  { k: "Minutes processed", v: "3,420" },
  { k: "Average upscale", v: "4K" },
];
const jobs = [
  { name: "launch-teaser.mp4", status: "Done", res: "1080p → 4K" },
  { name: "interview-cut.mov", status: "Processing", res: "720p → 4K" },
  { name: "drone-reel.mp4", status: "Queued", res: "1080p → 8K" },
];

function Dashboard() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <p className="text-xs font-bold tracking-[0.4em] text-primary">HYPER METHODE</p>
      <h1 className="mt-2 font-display text-4xl font-extrabold uppercase tracking-wider">Dashboard</h1>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.k} className="rounded-2xl border border-border bg-card p-6">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{s.k}</p>
            <p className="mt-3 font-display text-4xl font-extrabold">{s.v}</p>
          </div>
        ))}
      </div>
      <div className="mt-10 overflow-hidden rounded-2xl border border-border bg-card">
        <div className="border-b border-border px-6 py-4 text-xs font-bold uppercase tracking-[0.2em]">Recent jobs</div>
        {jobs.map((j) => (
          <div key={j.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 border-b border-border px-6 py-4 last:border-0 sm:grid-cols-3">
            <span className="truncate font-medium">{j.name}</span>
            <span className="hidden text-sm text-muted-foreground sm:block">{j.res}</span>
            <span className={`text-right text-xs font-bold uppercase tracking-wider ${j.status === "Done" ? "text-primary" : "text-muted-foreground"}`}>{j.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
