import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { CheckInPanel } from '@/components/tickets/CheckInPanel';
import { brand } from '@/components/Brand';
import { festival } from '@/content/festival';
import { ticketLink } from '@/lib/email';
import { getPublicClient } from '@/lib/supabase';

// A ticket is reachable only by its unguessable code (the QR). Never indexed.
export const metadata: Metadata = { title: 'Ticket', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type Ticket = { code: string; seat: number; quantity: number; name: string; ticketName: string; reference: string; checkedInAt: string | null };

export default async function TicketPage({ params }: { params: Promise<{ code: string }> }) {
  const code = decodeURIComponent((await params).code).toUpperCase();
  if (!/^[A-F0-9]{12}$/.test(code)) notFound();
  const client = getPublicClient();
  if (!client) notFound();
  const { data } = await client.rpc('jamza_get_ticket', { p_code: code });
  if (!data) notFound();
  const t = data as Ticket;
  const svg = await QRCode.toString(ticketLink(t.code), { type: 'svg', margin: 1, color: { dark: '#2a0838', light: '#ffffff' } });

  return (
    <section className="min-h-svh bg-[radial-gradient(70%_60%_at_80%_10%,#7a1aa3_0%,#430a5e_45%,#12031c_100%)] pb-20 pt-32 sm:pt-40">
      <div className="mx-auto max-w-md px-4">
        <article className="overflow-hidden rounded-[2rem] bg-cream text-plum shadow-[14px_18px_0_rgb(0_0_0/0.35)]">
          <div className="bg-grape px-6 pb-5 pt-6 text-center">
            <p className="display text-4xl text-lime">{brand(festival.name)}</p>
            <p className="mt-1 font-semibold text-cream/85">
              {festival.dateLabel} · {festival.hours}
            </p>
          </div>
          <div className="px-6 pb-7 pt-6 text-center">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-plum/55">
              {t.ticketName} · Ticket {t.seat} of {t.quantity}
            </p>
            <p className="display mt-1 text-3xl">{t.name}</p>
            <div className={`relative mx-auto mt-5 w-60 [&>svg]:h-auto [&>svg]:w-full ${t.checkedInAt ? 'opacity-25' : ''}`} dangerouslySetInnerHTML={{ __html: svg }} />
            <p className="mt-3 font-mono text-xl font-bold tracking-[0.22em]">{t.code}</p>
            {t.checkedInAt ? (
              <p className="mt-4 rounded-full bg-tomato px-4 py-2 font-bold text-cream">This ticket has been used</p>
            ) : (
              <p className="mt-4 text-sm text-plum/65">Show this QR code at the gate. It lets one person in, once.</p>
            )}
            <p className="mt-5 border-t-2 border-dashed border-plum/15 pt-4 text-sm text-plum/60">
              {festival.venue}, {festival.city} · Order {t.reference}
            </p>
          </div>
        </article>
        <CheckInPanel code={t.code} />
      </div>
    </section>
  );
}
