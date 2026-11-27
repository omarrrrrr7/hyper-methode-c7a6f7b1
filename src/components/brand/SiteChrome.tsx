import { Link } from "@tanstack/react-router";
import { Logo, LogoMark } from "./Logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link to="/" aria-label="HYPER METHODE home"><Logo /></Link>
        <nav className="flex items-center gap-6 text-xs font-semibold uppercase tracking-[0.2em]">
          <Link to="/" className="text-muted-foreground hover:text-foreground" activeOptions={{ exact: true }} activeProps={{ className: "text-foreground" }}>Home</Link>
          <Link to="/dashboard" className="rounded-full bg-primary px-4 py-2 text-primary-foreground shadow-glow hover:bg-primary/90">Dashboard</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-10 sm:flex-row">
        <Logo />
        <p className="text-xs font-semibold tracking-[0.3em] text-muted-foreground">VIDEO QUALITY. REDEFINED.</p>
        <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} HYPER METHODE</p>
      </div>
    </footer>
  );
}

export function BrandLoader() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6" role="status">
      <LogoMark className="h-16 w-16 animate-pulse" />
      <p className="font-display text-sm font-extrabold tracking-[0.4em]">HYPER METHODE</p>
      <div className="h-0.5 w-40 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/2 animate-[hm-load_1.2s_ease-in-out_infinite] bg-primary" />
      </div>
      <span className="sr-only">Loading HYPER METHODE</span>
    </div>
  );
}
