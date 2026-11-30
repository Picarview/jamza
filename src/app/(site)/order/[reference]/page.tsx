import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { Alert02Icon, BankIcon, CheckmarkCircle02Icon, Clock01Icon, SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { Icon } from '@/components/Icon';
import { CopyButton, PaymentForm } from '@/components/tickets/OrderParts';
import { festival } from '@/content/festival';
import { payments } from '@/content/payments';
import { emailConfigured, ticketLink } from '@/lib/email';
import { getPublicClient } from '@/lib/supabase';

// Private page: only reachable with the order's secret key.
export const metadata: Metadata = { title: 'Your order', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type Order = {
  reference: string;
  status: 'pending' | 'submitted' | 'confirmed' | 'rejected';
  name: string;
  email: string;
  ticketName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
  code: string | null;
  payerName: string | null;
  payerNumber: string | null;
  paymentRef: string | null;
  rejectReason: string | null;
  tickets: { code: string; seat: number; checkedInAt: string | null }[];
};

const money = (n: number) => `${festival.currency} ${Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(2)}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const steps = [
  { key: 'pending', label: 'Order placed' },
  { key: 'submitted', label: 'Payment sent' },
  { key: 'confirmed', label: 'Tickets issued' },
];

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ k?: string; new?: string }>;
}) {
  const [{ reference }, { k, new: fresh }] = await Promise.all([params, searchParams]);
  const ref = decodeURIComponent(reference).toUpperCase();
  if (!/^JMZ-[A-Z0-9]{5}$/.test(ref) || !k || !UUID.test(k)) notFound();
  const client = getPublicClient();
  if (!client) notFound();
  const { data } = await client.rpc('jamza_get_order', { p_reference: ref, p_key: k });
  if (!data) notFound();
  const order = data as Order;
  const emailed = emailConfigured();

  const qrs =
    order.status === 'confirmed'
      ? await Promise.all(
          order.tickets.map(async (t) => ({
            ...t,
            svg: await QRCode.toString(ticketLink(t.code), { type: 'svg', margin: 1, color: { dark: '#2a0838', light: '#ffffff' } }),
          })),
        )
      : [];
  const reached = order.status === 'rejected' ? 0 : steps.findIndex((s) => s.key === order.status);

  return (
    <section className="bg-[radial-gradient(70%_60%_at_80%_10%,#7a1aa3_0%,#430a5e_45%,#12031c_100%)] pb-24 pt-36 sm:pt-44">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <p className="eyebrow text-gold">
          {festival.name} {festival.edition} · Order {order.reference}
        </p>
        <h1 className="display mt-4 text-[clamp(3rem,9vw,5.5rem)] leading-[0.9]">
          {order.status === 'confirmed'
            ? 'You’re in!'
            : order.status === 'rejected'
              ? 'Payment not confirmed'
              : order.status === 'submitted'
                ? 'Checking your payment'
                : fresh
                  ? 'Order placed!'
                  : 'Finish your order'}
        </h1>

        {/* Progress */}
        <ol className="mt-8 flex flex-wrap gap-2">
          {steps.map((s, i) => (
            <li
              key={s.key}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${i <= reached && order.status !== 'rejected' ? 'bg-lime text-black' : 'glass text-cream/70'}`}
            >
              {i <= reached && order.status !== 'rejected' ? <Icon icon={CheckmarkCircle02Icon} size={16} /> : <Icon icon={Clock01Icon} size={16} />} {s.label}
            </li>
          ))}
        </ol>

        <div className="mt-10 rounded-[2rem] bg-cream p-6 text-plum shadow-[14px_18px_0_rgb(0_0_0/0.3)] sm:p-9">
          {/* Summary */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm text-plum/60">For {order.name}</p>
              <p className="display mt-1 text-3xl">
                {order.quantity} × {order.ticketName}
              </p>
              <p className="text-sm text-plum/60">
                {money(order.unitPrice)} each{order.code ? ` · code ${order.code}` : ''}
                {order.discount > 0 ? ` · group discount − ${money(order.discount)}` : ''}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-plum/60">Total</p>
              <p className="headline text-5xl">{money(order.total)}</p>
            </div>
          </div>

          {order.status === 'rejected' && (
            <div className="mt-8 flex gap-3 rounded-2xl bg-tomato/10 p-5">
              <Icon icon={Alert02Icon} size={22} className="shrink-0 text-tomato" />
              <div>
                <p className="font-bold">We couldn’t match a payment to this order.</p>
                {order.rejectReason && <p className="mt-1 text-plum/75">{order.rejectReason}</p>}
                <p className="mt-2 text-plum/75">
                  If you’ve paid, email{' '}
                  <a href={`mailto:${festival.email}?subject=${encodeURIComponent(`Order ${order.reference}`)}`} className="font-bold underline underline-offset-4">
                    {festival.email}
                  </a>{' '}
                  with your transaction ID.
                </p>
              </div>
            </div>
          )}

          {(order.status === 'pending' || order.status === 'submitted') && (
            <>
              <h2 className="display mt-10 text-3xl">1. Send {money(order.total)}</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {payments.momo && (
                  <div className="rounded-2xl border-2 border-plum/10 bg-white p-5">
                    <p className="flex items-center gap-2 font-bold">
                      <Icon icon={SmartPhone01Icon} size={20} /> {payments.momo.network}
                    </p>
                    <p className="mt-3 flex items-center justify-between gap-2 text-xl font-black tracking-wide">
                      {payments.momo.number} <CopyButton value={payments.momo.number.replace(/\s+/g, '')} />
                    </p>
                    <p className="text-plum/70">{payments.momo.name}</p>
                    {payments.momo.merchantId && <p className="mt-1 text-sm text-plum/60">Merchant ID: {payments.momo.merchantId}</p>}
                  </div>
                )}
                {payments.bank && (
                  <div className="rounded-2xl border-2 border-plum/10 bg-white p-5">
                    <p className="flex items-center gap-2 font-bold">
                      <Icon icon={BankIcon} size={20} /> {payments.bank.bank}
                    </p>
                    <p className="mt-3 flex items-center justify-between gap-2 text-xl font-black tracking-wide">
                      {payments.bank.accountNumber} <CopyButton value={payments.bank.accountNumber.replace(/\s+/g, '')} />
                    </p>
                    <p className="text-plum/70">{payments.bank.accountName}</p>
                    {payments.bank.branch && <p className="mt-1 text-sm text-plum/60">{payments.bank.branch}</p>}
                  </div>
                )}
              </div>
              <p className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-gold/20 p-4">
                Use <b className="tracking-wide">{order.reference}</b> as the payment reference. <CopyButton value={order.reference} />
              </p>

              <h2 className="display mt-10 text-3xl">2. Tell us you’ve paid</h2>
              <p className="mt-2 text-plum/70">We’ll match it to your order and email your tickets {payments.confirmWithin}.</p>
              <div className="mt-5">
                <PaymentForm
                  reference={order.reference}
                  accessKey={k}
                  submitted={order.status === 'submitted'}
                  defaults={{ payerName: order.payerName ?? order.name, payerNumber: order.payerNumber ?? '', paymentRef: order.paymentRef ?? '' }}
                />
              </div>
            </>
          )}

          {order.status === 'confirmed' && (
            <>
              <p className="mt-8 rounded-2xl bg-pine/10 p-4 font-semibold">
                Paid in full. Show one QR code per person at the gate; each code works once.{emailed ? ` We’ve also emailed them to ${order.email}.` : ''}
              </p>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                {qrs.map((t) => (
                  <li key={t.code} className="rounded-2xl border-2 border-dashed border-plum/20 bg-white p-5 text-center">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-plum/55">
                      Ticket {t.seat} of {order.quantity} · {order.ticketName}
                    </p>
                    <div className="mx-auto mt-3 w-44 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: t.svg }} />
                    <p className="mt-2 font-mono text-lg font-bold tracking-[0.2em]">{t.code}</p>
                    {t.checkedInAt ? (
                      <p className="mt-2 text-sm font-bold text-tomato">Used</p>
                    ) : (
                      <a href={`/t/${t.code}`} className="mt-2 inline-block text-sm font-bold underline underline-offset-4">
                        Open ticket
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <p className="mt-6 text-sm text-cream/60">
          Bookmark this page: it’s your private link to this order.{emailed ? ` We’ve emailed it to ${order.email}.` : ''}
        </p>
      </div>
    </section>
  );
}
