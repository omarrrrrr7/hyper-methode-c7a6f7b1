import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { adjustCredits, getAdminOverview } from '@/lib/admin.functions';

const overviewQuery = queryOptions({ queryKey: ['admin-overview'], queryFn: () => getAdminOverview(), retry: false });

export const Route = createFileRoute('/_authenticated/admin')({
  head: () => ({ meta: [{ title: 'Admin — HYPER METHODE' }, { name: 'robots', content: 'noindex' }] }),
  component: AdminPage,
});

function AdminPage() {
  const q = useQuery(overviewQuery);
  const cache = useQueryClient();
  const adjust = useServerFn(adjustCredits);
  const [form, setForm] = useState({ userId: '', amount: '', reason: '' });
  const m = useMutation({
    mutationFn: () => adjust({ data: { userId: form.userId, amount: Number(form.amount), reason: form.reason } }),
    onSuccess: () => { toast.success('Credits updated and logged.'); setForm({ userId: '', amount: '', reason: '' }); void cache.invalidateQueries({ queryKey: ['admin-overview'] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not update credits.'),
  });
  if (q.isPending) return <p className="p-10 text-sm text-muted-foreground">Loading…</p>;
  if (q.isError) return <div className="mx-auto max-w-xl px-6 py-20 text-center"><h1 className="font-display text-2xl font-extrabold">Admins only</h1><p className="mt-3 text-sm text-muted-foreground">Your account does not have access to this page.</p></div>;
  const d = q.data;
  const cell = 'px-3 py-2 text-left align-top';
  return <div className="mx-auto max-w-7xl px-6 py-10">
    <p className="section-label">ADMIN</p><h1 className="mt-3 font-display text-3xl font-extrabold">Control room</h1>
    <section className="mt-8 rounded-xl border border-border bg-card p-5">
      <h2 className="font-semibold">Adjust credits</h2>
      <form className="mt-4 grid gap-3 md:grid-cols-[2fr_1fr_3fr_auto]" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        <select aria-label="User" required className="platform-input" value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })}><option value="">Choose user</option>{d.users.map((u) => <option key={u.id} value={u.id}>{u.email || u.name || u.id}</option>)}</select>
        <input aria-label="Amount" required type="number" placeholder="+50 or -20" className="platform-input" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        <input aria-label="Reason" required minLength={3} maxLength={300} placeholder="Reason (logged)" className="platform-input" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        <Button type="submit" disabled={m.isPending}>Apply</Button>
      </form>
    </section>
    <Table title={`Users (${d.users.length})`} head={['Email', 'Name', 'Plan', 'Credits', 'Devices']} rows={d.users.map((u) => [u.email, u.name, u.plan, String(u.credits), u.devices.join(', ') || '—'])} cell={cell} />
    <Table title="Subscriptions" head={['User', 'Plan', 'Status', 'Period end', 'Cancel at end', 'Revoked']} rows={d.subscriptions.map((s) => [s.user_id.slice(0, 8), s.plan, s.status, s.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : '—', s.cancel_at_period_end ? 'yes' : 'no', s.revoked_at ? 'yes' : 'no'])} cell={cell} />
    <Table title="Payments" head={['Order', 'User', 'Plan', 'Credits', 'Amount', 'Status', 'Flagged']} rows={d.orders.map((o) => [o.order_id.slice(0, 10), o.user_id.slice(0, 8), o.plan, String(o.credits), `${(o.amount / 100).toFixed(2)} ${o.currency.toUpperCase()}`, o.status, o.flagged ? 'yes' : ''])} cell={cell} />
    <Table title="Webhook events" head={['When', 'Type', 'User', 'Note']} rows={d.events.map((e) => [new Date(e.processed_at).toLocaleString(), e.event_type, e.user_id?.slice(0, 8) ?? '—', e.note ?? ''])} cell={cell} />
    <Table title="Credit adjustments" head={['When', 'User', 'Amount', 'Reason', 'By']} rows={d.adjustments.map((a) => [new Date(a.created_at).toLocaleString(), a.user_id.slice(0, 8), String(a.amount), a.reason, a.admin_id.slice(0, 8)])} cell={cell} />
  </div>;
}

function Table({ title, head, rows, cell }: { title: string; head: string[]; rows: string[][]; cell: string }) {
  return <section className="mt-8"><h2 className="font-semibold">{title}</h2>{rows.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Nothing yet.</p> : <div className="mt-3 overflow-x-auto rounded-lg border border-border"><table className="w-full text-sm"><thead className="bg-card text-xs text-muted-foreground"><tr>{head.map((h) => <th key={h} className={cell}>{h}</th>)}</tr></thead><tbody className="divide-y divide-border">{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={cell}>{c}</td>)}</tr>)}</tbody></table></div>}</section>;
}
