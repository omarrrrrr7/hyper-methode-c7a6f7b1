import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import type { User } from '@supabase/supabase-js';
import { LogOut, Menu, UserRound, Wallet, X } from 'lucide-react';
import { toast } from 'sonner';
import { Logo, LogoMark } from './Logo';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { availableCredits } from '@/lib/video-rules';

const navigation = [
  { to: '/', label: 'Home' },
  { to: '/tiktok-hd', label: 'TikTok HD' },
  { to: '/post', label: 'Post' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/checker', label: 'Checker' },
  { to: '/enhancer', label: 'Enhancer' },
] as const;

export function SiteHeader({ user }: { user: User | null }) {
  const [open, setOpen] = useState(false);
  const [credits, setCredits] = useState<number | null>(null);
  const [name, setName] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    if (!user) {
      setCredits(null);
      setName('');
      return;
    }
    void Promise.all([
      supabase.from('credit_wallets').select('trial_balance,purchased_balance,subscription_balance').eq('user_id', user.id).single(),
      supabase.from('profiles').select('full_name,trial_end').eq('id', user.id).single(),
    ]).then(([wallet, profile]) => {
      if (!active) return;
      if (wallet.data && profile.data) setCredits(availableCredits(wallet.data, profile.data.trial_end));
      setName(profile.data?.full_name ?? '');
    });
    return () => { active = false; };
  }, [user]);

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) toast.error(error.message);
    else {
      setOpen(false);
      await navigate({ to: '/' });
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-4 lg:px-8">
        <Link to="/" aria-label="HYPER METHODE home" onClick={() => setOpen(false)}><Logo /></Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-5 lg:flex">
          {navigation.map((item) => <Link key={item.to} to={item.to} className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground" activeOptions={{ exact: item.to === '/' }} activeProps={{ className: 'text-primary' }}>{item.label}</Link>)}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {user ? <>
            <Button asChild variant="ghost" size="sm"><Link to="/credits"><Wallet />{credits ?? '—'} credits</Link></Button>
            <Button asChild variant="ghost" size="sm"><Link to="/settings" aria-label="Open profile settings"><UserRound />{name || 'Profile'}</Link></Button>
            <Button variant="outline" size="sm" onClick={() => void signOut()}><LogOut />Sign out</Button>
          </> : <>
            <Button asChild variant="ghost" size="sm"><Link to="/auth">Sign in</Link></Button>
            <Button asChild size="sm"><Link to="/auth">Get started</Link></Button>
          </>}
        </div>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} onClick={() => setOpen((value) => !value)}>{open ? <X /> : <Menu />}</Button>
      </div>
      {open && <div className="border-t border-border px-5 py-5 lg:hidden">
        <nav aria-label="Mobile navigation" className="grid gap-1">{navigation.map((item) => <Button key={item.to} asChild variant="ghost" className="justify-start"><Link to={item.to} onClick={() => setOpen(false)}>{item.label}</Link></Button>)}</nav>
        <div className="mt-4 border-t border-border pt-4">{user ? <div className="grid gap-2"><Button asChild variant="ghost" className="justify-start"><Link to="/dashboard" onClick={() => setOpen(false)}>Dashboard</Link></Button><Button asChild variant="ghost" className="justify-start"><Link to="/credits" onClick={() => setOpen(false)}><Wallet />{credits ?? '—'} credits</Link></Button><Button asChild variant="ghost" className="justify-start"><Link to="/settings" onClick={() => setOpen(false)}><UserRound />{name || 'Profile settings'}</Link></Button><Button variant="outline" onClick={() => void signOut()}><LogOut />Sign out</Button></div> : <div className="grid grid-cols-2 gap-3"><Button asChild variant="outline"><Link to="/auth" onClick={() => setOpen(false)}>Sign in</Link></Button><Button asChild><Link to="/auth" onClick={() => setOpen(false)}>Get started</Link></Button></div>}</div>
      </div>}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-6 py-10 sm:flex-row">
        <Logo />
        <p className="text-center text-[10px] font-semibold tracking-[0.3em] text-muted-foreground">VIDEO QUALITY. REDEFINED.</p>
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
      <div className="h-0.5 w-40 overflow-hidden rounded-full bg-muted"><div className="h-full w-1/2 animate-[hm-load_1.2s_ease-in-out_infinite] bg-primary" /></div>
      <span className="sr-only">Loading HYPER METHODE</span>
    </div>
  );
}
