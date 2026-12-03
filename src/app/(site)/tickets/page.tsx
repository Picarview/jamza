import type { Metadata } from 'next';
import { ArrowUpRight01Icon, BankIcon, Mail01Icon, Ticket02Icon } from '@hugeicons/core-free-icons';
import { Icon } from '@/components/Icon';
import { PageHeader } from '@/components/PageHeader';
import { Reveal } from '@/components/Reveal';
import { UssdCode } from '@/components/UssdCode';
import { Checkout, type CheckoutTicket } from '@/components/tickets/Checkout';
import { festival } from '@/content/festival';
import { payments, ticketSalesOpen } from '@/content/payments';
import { getPublicContent } from '@/lib/content';
import { isExternal, linkProps } from '@/lib/links';
import { baseOpenGraph } from '@/lib/site';
import { getPublicClient } from '@/lib/supabase';

export const metadata: Metadata = {
  title: 'Tickets',
  description: `Get your ${festival.name} ${festival.edition} tickets on ${festival.ticketPartner} or by USSD (${festival.ussd}).`,
  alternates: { canonical: '/tickets' },
  openGraph: {
    ...baseOpenGraph,
    url: '/tickets',
    title: `Tickets — ${festival.name} ${festival.edition}`,
  },
};

// Availability changes as people buy.
export const dynamic = 'force-dynamic';

const steps = [
  { icon: Ticket02Icon, title: 'Order', text: 'Pick your tickets and enter your details.' },
  {
    icon: BankIcon,
    title: 'Pay',
    text: 'Send the total by MoMo or bank transfer, then enter the transaction ID.',
  },
  {
    icon: Mail01Icon,
    title: 'Get your tickets',
    text: `We confirm your payment ${payments.confirmWithin} and email your receipt and QR tickets.`,
  },
];

async function availability() {
  const client = getPublicClient();
  if (!client) return null;
  const { data, error } = await client.rpc('jamza_ticket_availability');
  if (error) return null;
  return new Map(
    (data as { id: string; on_sale: boolean; remaining: number | null }[]).map((r) => [r.id, r]),
  );
}

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; code?: string }>;
}) {
  const [{ tickets }, live, { type, code }] = await Promise.all([
    getPublicContent(),
    availability(),
    searchParams,
  ]);
  const options: CheckoutTicket[] = tickets
    .filter((t) => t.online && t.price !== null)
    .map((t) => {
      const a = live?.get(t.id);
      const inWindow =
        (!t.startsAt || new Date(t.startsAt) <= new Date()) &&
        (!t.endsAt || new Date(t.endsAt) >= new Date());
      return {
        id: t.id,
        name: t.name,
        price: t.price!,
        note: t.note,
        group: Boolean(t.group),
        onSale: a ? a.on_sale : inWindow,
        remaining: a?.remaining ?? null,
      };
    });

  return (
    <>
      <PageHeader
        tone="plum"
        eyebrow={`${festival.name} ${festival.edition} · ${festival.shortDate}`}
        title="Get your tickets"
        intro={festival.allAccess}
      />

      {isExternal(festival.ticketUrl) ? (
        <section className="bg-night py-20 sm:py-24">
          <div className="mx-auto max-w-3xl space-y-8 px-4 sm:px-6">
            <Reveal>
              <div className="rounded-[2rem] bg-cream p-8 text-plum shadow-[14px_18px_0_rgb(0_0_0/0.3)] sm:p-10">
                <p className="eyebrow text-tomato">Tickets are on sale</p>
                <p className="display mt-3 text-5xl">Buy on {festival.ticketPartner}</p>
                <p className="mt-4 max-w-md text-plum/75">
                  Pick your ticket, pay securely, and your ticket is sent to you straight away.
                </p>
                <a
                  href={festival.ticketUrl!}
                  {...linkProps(festival.ticketUrl)}
                  className="btn mt-7 bg-plum px-8 py-4 text-lg text-cream shadow-[5px_6px_0_var(--color-tomato)]"
                >
                  <Icon icon={Ticket02Icon} size={20} /> Get tickets on {festival.ticketPartner}{' '}
                  <Icon icon={ArrowUpRight01Icon} size={18} />
                </a>
              </div>
            </Reveal>
            {festival.ussd && (
              <Reveal delay={0.05}>
                <UssdCode tone="light" />
              </Reveal>
            )}
            <Reveal delay={0.1}>
              <h2 className="eyebrow text-gold">Prices</h2>
              <ul className="mt-4 divide-y divide-cream/10 rounded-[1.5rem] border-2 border-cream/10">
                {tickets
                  .filter((t) => t.price !== null)
                  .map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-4">
                      <span>
                        <span className="block font-bold">{t.name}</span>
                        <span className="text-sm text-cream/60">{t.note}</span>
                      </span>
                      <span className="headline text-2xl text-lime">
                        {festival.currency} {t.price}
                      </span>
                    </li>
                  ))}
              </ul>
              <p className="mt-4 text-sm text-cream/60">
                Questions? Write to{' '}
                <a
                  href={`mailto:${festival.email}`}
                  className="font-bold text-cream underline underline-offset-4"
                >
                  {festival.email}
                </a>
                .
              </p>
            </Reveal>
          </div>
        </section>
      ) : (
        <section className="bg-night py-20 sm:py-24">
          <div className="mx-auto grid max-w-6xl items-start gap-12 px-4 sm:px-6 lg:grid-cols-[1.25fr_0.75fr]">
            <Reveal>
              {festival.ussd && (
                <div className="mb-8">
                  <UssdCode tone="light" />
                </div>
              )}
              {ticketSalesOpen && live ? (
                <Checkout tickets={options} initial={type} askCode={code === '1'} />
              ) : (
                <div className="rounded-[2rem] bg-cream p-8 text-plum shadow-[14px_18px_0_rgb(0_0_0/0.3)] sm:p-10">
                  <p className="eyebrow text-tomato">Almost time</p>
                  <p className="display mt-3 text-5xl">
                    {festival.ussd ? 'Online checkout opens soon' : 'Ticket sales open very soon'}
                  </p>
                  <p className="mt-4 max-w-md text-plum/75">
                    {festival.ussd
                      ? `Buy now with ${festival.ussd} on any phone. `
                      : 'We’re setting up payments now. '}
                    Follow{' '}
                    <a
                      href={festival.instagram.url}
                      className="font-bold underline underline-offset-4"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {festival.instagram.handle}
                    </a>{' '}
                    for updates.
                  </p>
                </div>
              )}
            </Reveal>

            <Reveal delay={0.1}>
              <h2 className="eyebrow text-gold">How it works</h2>
              <ol className="mt-6 space-y-6">
                {steps.map((s, i) => (
                  <li key={s.title} className="flex gap-4">
                    <span className="grid size-12 shrink-0 place-items-center rounded-full bg-cream text-plum">
                      <Icon icon={s.icon} size={22} />
                    </span>
                    <span>
                      <span className="display block text-2xl">
                        {i + 1}. {s.title}
                      </span>
                      <span className="text-cream/75">{s.text}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-8 rounded-2xl border-2 border-dashed border-cream/20 p-4 text-sm text-cream/70">
                Your ticket is a QR code. Each code lets one person in, once. Questions? Write to{' '}
                <a
                  href={`mailto:${festival.email}`}
                  className="font-bold text-cream underline underline-offset-4"
                >
                  {festival.email}
                </a>
                .
              </p>
            </Reveal>
          </div>
        </section>
      )}
    </>
  );
}
