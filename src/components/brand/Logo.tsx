export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="hm-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--primary-glow)" />
          <stop offset="1" stopColor="var(--primary)" />
        </linearGradient>
      </defs>
      <rect x="6" y="6" width="9" height="52" fill="url(#hm-g)" />
      <path d="M24 6h9l7 12 7-12h11v52h-9V26l-9 14-8-13v31h-8z" fill="url(#hm-g)" />
      <rect x="15" y="28" width="9" height="8" fill="var(--foreground)" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="font-display text-lg font-extrabold tracking-[0.2em] text-foreground">
        HYPER<span className="text-primary"> METHODE</span>
      </span>
    </span>
  );
}
