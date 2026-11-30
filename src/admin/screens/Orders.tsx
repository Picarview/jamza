'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckmarkCircle02Icon, Copy01Icon, Mail01Icon, RefreshIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { adminOrderAction } from '@/app/ticket-actions';
import { Icon } from '@/components/Icon';
import { adminClient } from '../supabase';
import { useAdmin } from '../store';
import { Badge, Button, Card, Drawer, PageTitle } from '../ui';

export type Order = {
  id: string;
  reference: string;
  access_key: string;
  ticket_type: string;
  quantity: number;
  unit_price: number;
  discount: number;
  total: number;
  name: string;
  email: string;
  phone: string;
  status: 'pending' | 'submitted' | 'confirmed' | 'rejected';
  payer_name: string | null;
  payer_number: string | null;
  payment_ref: string | null;
  submitted_at: string | null;
  confirmed_at: string | null;
  reject_reason: string | null;
  email_sent_at: string | null;
  created_at: string;
  type: { name: string } | null;
  voucher: { code: string } | null;
  tickets: { code: string; seat: number; checked_in_at: string | null }[];
};

const tabs = [
  { key: 'submitted', label: 'To check' },
  { key: 'pending', label: 'Awaiting payment' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' },
] as const;
type Tab = (typeof tabs)[number]['key'];

const money = (n: number) => `GHC ${Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(2)}`;
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) : '—';
const stale = (o: Order) => o.status === 'pending' && Date.now() - new Date(o.created_at).getTime() > 48 * 3600_000;

function StatusBadge({ o }: { o: Order }) {
  if (o.status === 'confirmed') return <Badge tone="green">Confirmed</Badge>;
  if (o.status === 'rejected') return <Badge tone="red">Rejected</Badge>;
  if (o.status === 'submitted') return <Badge tone="gold">To check</Badge>;
  return stale(o) ? <Badge tone="grey">Unpaid · expired</Badge> : <Badge tone="plum">Awaiting payment</Badge>;
}

export function Orders() {
  const { mode } = useAdmin();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('submitted');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Order | null>(null);

  const load = useCallback(async () => {
    const db = adminClient();
    if (!db) return;
    setLoading(true);
    const { data, error } = await db
      .from('jamza_orders')
      .select('*, type:jamza_ticket_types(name), voucher:jamza_vouchers(code), tickets:jamza_tickets(code, seat, checked_in_at)')
      .order('created_at', { ascending: false })
      .limit(2000);
    setLoading(false);
    if (error) return setError(/relation|does not exist|schema cache/i.test(error.message) ? 'Run the tickets migration in Supabase first.' : error.message);
    setError('');
    setOrders(data as Order[]);
  }, []);

  useEffect(() => {
    if (mode !== 'supabase') return;
    void load();
    const id = setInterval(() => document.visibilityState === 'visible' && load(), 60_000);
    return () => clearInterval(id);
  }, [mode, load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const o of orders) c[o.status] = (c[o.status] ?? 0) + 1;
    return c;
  }, [orders]);

  const stats = useMemo(() => {
    const confirmed = orders.filter((o) => o.status === 'confirmed');
    return {
      sold: confirmed.reduce((s, o) => s + o.quantity, 0),
      revenue: confirmed.reduce((s, o) => s + Number(o.total), 0),
      toCheck: counts.submitted ?? 0,
      checkedIn: confirmed.reduce((s, o) => s + o.tickets.filter((t) => t.checked_in_at).length, 0),
    };
  }, [orders, counts]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders
      .filter((o) => tab === 'all' || o.status === tab)
      .filter((o) => !q || `${o.reference} ${o.name} ${o.email} ${o.phone} ${o.payment_ref ?? ''} ${o.payer_name ?? ''} ${o.payer_number ?? ''}`.toLowerCase().includes(q));
  }, [orders, tab, query]);

  if (mode !== 'supabase') {
    return (
      <>
        <PageTitle title="Orders" />
        <Card className="mt-8 p-8">
          <p className="display text-3xl">Needs the live database</p>
          <p className="mt-3 max-w-xl text-plum/70">Ticket orders are only available when the admin is connected to Supabase.</p>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageTitle
        title="Orders"
        intro="Ticket orders paid by MoMo or bank transfer. Check the money arrived, then confirm: the buyer is emailed their receipt and QR tickets."
        actions={
          <Button variant="ghost" onClick={load}>
            <Icon icon={RefreshIcon} size={16} /> Refresh
          </Button>
        }
      />

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['To check', stats.toCheck],
          ['Tickets sold', stats.sold],
          ['Confirmed revenue', money(stats.revenue)],
          ['Checked in', stats.checkedIn],
        ].map(([label, value]) => (
          <Card key={label as string} className="p-5">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-plum/50">{label}</p>
            <p className="headline mt-1 text-3xl">{value}</p>
          </Card>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${tab === t.key ? 'droplet text-plum' : 'glass text-cream/80 hover:text-cream'}`}
          >
            {t.label} <span className="opacity-60">{counts[t.key] ?? 0}</span>
          </button>
        ))}
      </div>

      <Card className="mt-5 overflow-hidden">
        <div className="border-b border-plum/10 p-4">
          <label className="relative block sm:max-w-sm">
            <span className="sr-only">Search orders</span>
            <Icon icon={Search01Icon} size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-plum/40" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Reference, name, phone, transaction ID…"
              className="w-full rounded-full border-2 border-plum/10 bg-white py-2.5 pl-11 pr-4 focus:border-plum focus:outline-none"
            />
          </label>
        </div>
        {error && <p className="p-6 font-semibold text-tomato">{error}</p>}
        {!error && (
          <ul className="divide-y divide-plum/5">
            {shown.map((o) => (
              <li key={o.id}>
                <button type="button" onClick={() => setOpen(o)} className="grid w-full gap-2 px-5 py-4 text-left transition-colors hover:bg-plum/[0.04] sm:grid-cols-[8rem_1fr_auto] sm:items-center sm:gap-5">
                  <span className="font-mono font-bold tracking-wide">{o.reference}</span>
                  <span className="min-w-0">
                    <span className="block truncate font-bold">{o.name}</span>
                    <span className="block truncate text-sm text-plum/60">
                      {o.quantity} × {o.type?.name ?? o.ticket_type} · {when(o.created_at)}
                      {o.payment_ref ? ` · Txn ${o.payment_ref}` : ''}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 sm:justify-end">
                    <span className="headline text-xl">{money(o.total)}</span>
                    <StatusBadge o={o} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!error && !shown.length && <p className="p-10 text-center text-plum/50">{loading ? 'Loading…' : query ? 'No matches.' : 'Nothing here.'}</p>}
      </Card>

      <OrderDrawer
        order={open}
        onClose={() => setOpen(null)}
        onChanged={async () => {
          await load();
          setOpen(null);
        }}
      />
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-plum/5 py-2.5">
      <span className="text-sm text-plum/55">{label}</span>
      <span className="text-right font-semibold">{children}</span>
    </div>
  );
}

function OrderDrawer({ order: o, onClose, onChanged }: { order: Order | null; onClose: () => void; onChanged: () => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    setMessage('');
    setRejecting(false);
    setReason('');
  }, [o?.id]);

  const run = async (action: 'confirm' | 'reject' | 'resend') => {
    if (!o) return;
    const db = adminClient();
    const { data } = (await db?.auth.getSession()) ?? { data: { session: null } };
    if (!data.session) return setMessage('Your session expired. Sign in again.');
    setBusy(action);
    const res = await adminOrderAction(data.session.access_token, o.id, action, reason);
    setBusy(null);
    setMessage(res.message);
    if (res.ok && action !== 'resend') {
      window.setTimeout(() => void onChanged(), res.emailed === false ? 2500 : 900);
    }
  };

  const buyerLink = o ? `${window.location.origin}/order/${o.reference}?k=${o.access_key}` : '';
  const whatsapp = o
    ? `https://wa.me/${o.phone.replace(/[^\d]/g, '').replace(/^0/, '233')}?text=${encodeURIComponent(`Hi ${o.name}, here’s your JAMZA! order ${o.reference}: ${buyerLink}`)}`
    : '';

  return (
    <Drawer
      open={Boolean(o)}
      title={o ? `Order ${o.reference}` : 'Order'}
      onClose={onClose}
      footer={
        o && (
          <>
            {o.status !== 'confirmed' && o.status !== 'rejected' ? (
              <Button variant="danger" onClick={() => setRejecting((r) => !r)} disabled={Boolean(busy)}>
                Reject
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => run('resend')} disabled={Boolean(busy)}>
                <Icon icon={Mail01Icon} size={16} /> {busy === 'resend' ? 'Sending…' : 'Resend email'}
              </Button>
            )}
            {o.status !== 'confirmed' && o.status !== 'rejected' && (
              <Button onClick={() => run('confirm')} disabled={Boolean(busy)}>
                <Icon icon={CheckmarkCircle02Icon} size={16} /> {busy === 'confirm' ? 'Confirming…' : 'Payment received · confirm'}
              </Button>
            )}
          </>
        )
      }
    >
      {o && (
        <div>
          <div className="flex items-center justify-between gap-4">
            <StatusBadge o={o} />
            <span className="headline text-4xl">{money(o.total)}</span>
          </div>

          {o.status === 'submitted' && (
            <div className="mt-5 rounded-2xl bg-gold/25 p-4">
              <p className="font-bold">Check your MoMo / bank for:</p>
              <p className="mt-1">
                {money(o.total)} from <b>{o.payer_name}</b> ({o.payer_number})
              </p>
              <p>
                Transaction ID: <b className="font-mono">{o.payment_ref}</b>
              </p>
            </div>
          )}
          {o.status === 'pending' && (
            <p className="mt-5 rounded-2xl bg-plum/5 p-4 text-sm text-plum/70">
              The buyer hasn’t sent payment details yet. If they paid but didn’t fill in the form, you can still confirm once you’ve found the payment.
            </p>
          )}

          <div className="mt-5">
            <Row label="Buyer">{o.name}</Row>
            <Row label="Email">
              <a href={`mailto:${o.email}`} className="underline underline-offset-2">
                {o.email}
              </a>
            </Row>
            <Row label="Phone">
              <a href={`tel:${o.phone}`} className="underline underline-offset-2">
                {o.phone}
              </a>
            </Row>
            <Row label="Tickets">
              {o.quantity} × {o.type?.name ?? o.ticket_type} at {money(o.unit_price)}
            </Row>
            {Number(o.discount) > 0 && <Row label="Group discount">− {money(o.discount)}</Row>}
            {o.voucher && <Row label="Code">{o.voucher.code}</Row>}
            <Row label="Ordered">{when(o.created_at)}</Row>
            {o.submitted_at && <Row label="Payment sent">{when(o.submitted_at)}</Row>}
            {o.confirmed_at && <Row label="Confirmed">{when(o.confirmed_at)}</Row>}
            {o.reject_reason && <Row label="Reason">{o.reject_reason}</Row>}
            <Row label="Last email">{o.email_sent_at ? when(o.email_sent_at) : 'Not sent'}</Row>
          </div>

          {o.status === 'confirmed' && o.tickets.length > 0 && (
            <div className="mt-6">
              <p className="text-sm font-bold">Tickets</p>
              <ul className="mt-2 grid gap-2">
                {[...o.tickets]
                  .sort((a, b) => a.seat - b.seat)
                  .map((t) => (
                    <li key={t.code} className="flex items-center justify-between rounded-xl bg-white px-4 py-2.5">
                      <a href={`/t/${t.code}`} target="_blank" rel="noopener noreferrer" className="font-mono font-bold tracking-wider underline-offset-2 hover:underline">
                        {t.code}
                      </a>
                      {t.checked_in_at ? <Badge tone="grey">In at {when(t.checked_in_at)}</Badge> : <Badge tone="green">Not used</Badge>}
                    </li>
                  ))}
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(buyerLink)}
              className="inline-flex items-center gap-2 rounded-full border-2 border-plum/15 px-4 py-2 text-sm font-bold hover:border-plum/40"
            >
              <Icon icon={Copy01Icon} size={16} /> Copy buyer’s order link
            </button>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full border-2 border-plum/15 px-4 py-2 text-sm font-bold hover:border-plum/40">
              Send link on WhatsApp
            </a>
          </div>

          {rejecting && (
            <div className="mt-6 rounded-2xl border-2 border-tomato/30 p-4">
              <label className="block">
                <span className="text-sm font-bold">Reason (sent to the buyer)</span>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  maxLength={300}
                  placeholder="e.g. We couldn’t find a payment with that transaction ID."
                  className="mt-1.5 w-full rounded-2xl border-2 border-plum/15 bg-white px-4 py-2.5 focus:border-plum focus:outline-none"
                />
              </label>
              <div className="mt-3 flex justify-end">
                <Button variant="danger" onClick={() => run('reject')} disabled={Boolean(busy)}>
                  {busy === 'reject' ? 'Rejecting…' : 'Reject order'}
                </Button>
              </div>
            </div>
          )}

          {message && (
            <p className="mt-5 rounded-2xl bg-plum/5 p-4 text-sm font-semibold" role="status">
              {message}
            </p>
          )}
        </div>
      )}
    </Drawer>
  );
}
