'use client';

import { useActionState, useState } from 'react';
import { ArrowRight01Icon, DiscountTag01Icon, MinusSignIcon, PlusSignIcon } from '@hugeicons/core-free-icons';
import { createOrder, type CheckoutState } from '@/app/ticket-actions';
import { festival } from '@/content/festival';
import { Icon } from '../Icon';

export type CheckoutTicket = {
  id: string;
  name: string;
  price: number;
  note: string;
  group: boolean;
  onSale: boolean;
  remaining: number | null;
};

const input =
  'mt-2 w-full rounded-2xl border-2 border-plum/15 bg-white px-4 py-3 text-base text-plum placeholder:text-plum/35 transition-colors focus:border-plum focus:outline-none';
const money = (n: number) => `${festival.currency} ${Number.isInteger(n) ? n : n.toFixed(2)}`;

/** Ticket picker + buyer details. Prices shown here are a preview; the database sets the real total. */
export function Checkout({ tickets, initial, askCode = false }: { tickets: CheckoutTicket[]; initial?: string; askCode?: boolean }) {
  const [state, action, pending] = useActionState<CheckoutState, FormData>(createOrder, { status: 'idle', message: '' });
  const available = tickets.filter((t) => t.onSale && t.remaining !== 0);
  const [type, setType] = useState(available.find((t) => t.id === initial)?.id ?? available.find((t) => t.id === 'regular')?.id ?? available[0]?.id);
  const [qty, setQty] = useState(1);
  const [code, setCode] = useState('');
  const [showCode, setShowCode] = useState(askCode);

  const chosen = tickets.find((t) => t.id === type);
  const max = Math.min(10, chosen?.remaining ?? 10);
  const usingCode = showCode && code.length >= 4;
  const count = usingCode ? 1 : qty;
  const subtotal = (chosen?.price ?? 0) * count;
  const discount = !usingCode && chosen?.group && count >= festival.groupDeal.minimum ? Math.round(subtotal * festival.groupDeal.discount) / 100 : 0;

  if (!available.length) {
    return (
      <div className="rounded-[2rem] bg-cream p-8 text-center text-plum shadow-[14px_18px_0_rgb(0_0_0/0.3)]">
        <p className="display text-4xl">Online sales are closed</p>
        <p className="mt-3 text-plum/70">Tickets are still available at the gate on {festival.shortDate}.</p>
      </div>
    );
  }

  return (
    <form action={action} className="rounded-[2rem] bg-cream p-6 text-plum shadow-[14px_18px_0_rgb(0_0_0/0.3)] sm:p-9">
      <label className="hidden" aria-hidden>
        Website <input name="website" tabIndex={-1} autoComplete="off" />
      </label>

      <fieldset>
        <legend className="display text-3xl">1. Pick your ticket</legend>
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {tickets.map((t) => {
            const off = !t.onSale || t.remaining === 0;
            const active = t.id === type;
            return (
              <label
                key={t.id}
                className={`relative flex cursor-pointer flex-col rounded-2xl border-2 p-4 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-plum ${
                  off ? 'cursor-not-allowed border-plum/10 opacity-45' : active ? 'border-plum bg-white' : 'border-plum/15 bg-white/60 hover:border-plum/40'
                }`}
              >
                <input
                  type="radio"
                  name="type"
                  value={t.id}
                  checked={active}
                  disabled={off}
                  onChange={() => {
                    setType(t.id);
                    setQty((q) => Math.min(q, Math.min(10, t.remaining ?? 10)));
                  }}
                  className="sr-only"
                />
                <span className="font-bold">{t.name}</span>
                <span className="headline mt-1 text-3xl">{money(t.price)}</span>
                <span className="mt-1 text-xs text-plum/60">{t.remaining === 0 ? 'Sold out' : !t.onSale ? 'Not on sale' : t.note}</span>
                {t.remaining !== null && t.remaining > 0 && t.remaining <= 20 && (
                  <span className="mt-2 w-fit rounded-full bg-tomato px-2 py-0.5 text-[0.7rem] font-bold text-cream">{t.remaining} left</span>
                )}
              </label>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <span className="font-bold">How many?</span>
          <span className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={usingCode || qty <= 1}
              aria-label="One fewer ticket"
              className="grid size-11 place-items-center rounded-full border-2 border-plum/15 disabled:opacity-30"
            >
              <Icon icon={MinusSignIcon} size={18} />
            </button>
            <span className="w-10 text-center text-2xl font-black tabular-nums" aria-live="polite">
              {count}
            </span>
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(max, q + 1))}
              disabled={usingCode || qty >= max}
              aria-label="One more ticket"
              className="grid size-11 place-items-center rounded-full bg-plum text-cream disabled:opacity-30"
            >
              <Icon icon={PlusSignIcon} size={18} />
            </button>
            <input type="hidden" name="quantity" value={count} />
          </span>
        </div>
        {chosen?.group && !usingCode && (
          <p className="mt-2 text-sm text-plum/60">
            {count >= festival.groupDeal.minimum
              ? `Group discount applied: ${festival.groupDeal.discount}% off.`
              : `Buying ${festival.groupDeal.minimum} or more? You get ${festival.groupDeal.discount}% off.`}
          </p>
        )}

        <div className="mt-5">
          {showCode ? (
            <label className="block">
              <span className="text-sm font-bold">Community or discount code</span>
              <input
                name="code"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                maxLength={24}
                autoComplete="off"
                spellCheck={false}
                placeholder="ENTER CODE"
                className={`${input} font-black tracking-[0.2em]`}
              />
              <span className="mt-1 block text-xs text-plum/55">Codes are for one ticket per person. The discounted price is applied when you continue.</span>
            </label>
          ) : (
            <button type="button" onClick={() => setShowCode(true)} className="inline-flex items-center gap-2 text-sm font-bold text-plum underline-offset-4 hover:underline">
              <Icon icon={DiscountTag01Icon} size={16} /> Have a community or discount code?
            </button>
          )}
        </div>
      </fieldset>

      <fieldset className="mt-9">
        <legend className="display text-3xl">2. Your details</legend>
        <p className="mt-2 text-sm text-plum/65">We’ll email your order, receipt and tickets here.</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="text-sm font-bold">
              Full name <span className="text-tomato">*</span>
            </span>
            <input name="name" required maxLength={100} autoComplete="name" className={input} />
          </label>
          <label className="block">
            <span className="text-sm font-bold">
              Email <span className="text-tomato">*</span>
            </span>
            <input name="email" type="email" required maxLength={200} autoComplete="email" className={input} />
          </label>
          <label className="block">
            <span className="text-sm font-bold">
              Phone / WhatsApp <span className="text-tomato">*</span>
            </span>
            <input name="phone" type="tel" required maxLength={30} autoComplete="tel" className={input} />
          </label>
        </div>
      </fieldset>

      <div className="mt-9 rounded-2xl bg-plum/[0.06] p-5">
        <div className="flex items-center justify-between text-plum/70">
          <span>
            {count} × {chosen?.name}
          </span>
          <span>{usingCode ? 'Code price applied next' : money(subtotal)}</span>
        </div>
        {discount > 0 && (
          <div className="mt-1 flex items-center justify-between text-plum/70">
            <span>Group discount</span>
            <span>− {money(discount)}</span>
          </div>
        )}
        <div className="mt-3 flex items-end justify-between border-t-2 border-dashed border-plum/15 pt-3">
          <span className="font-bold">Total</span>
          <span className="headline text-4xl">{usingCode ? '—' : money(subtotal - discount)}</span>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xs text-sm text-plum/65">Next you’ll see where to send payment by MoMo or bank transfer.</p>
        <button type="submit" disabled={pending} className="btn ml-auto bg-plum text-cream shadow-[4px_5px_0_var(--color-tomato)] disabled:opacity-60">
          {pending ? 'Placing order…' : 'Continue to payment'} <Icon icon={ArrowRight01Icon} size={18} />
        </button>
      </div>
      <p role="status" aria-live="polite" className="mt-3 text-sm font-semibold text-tomato">
        {state.status === 'error' ? state.message : ''}
      </p>
    </form>
  );
}
