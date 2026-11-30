'use client';

import { useActionState, useState } from 'react';
import { CheckmarkCircle02Icon, Copy01Icon, SentIcon } from '@hugeicons/core-free-icons';
import { submitPayment, type PaymentState } from '@/app/ticket-actions';
import { Icon } from '../Icon';

/** Small "copy" pill for numbers buyers need to type into their MoMo / bank app. */
export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          setTimeout(() => setDone(false), 1800);
        } catch {}
      }}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 border-plum/15 px-3 py-1 text-xs font-bold transition-colors hover:border-plum/40"
    >
      <Icon icon={done ? CheckmarkCircle02Icon : Copy01Icon} size={14} /> {done ? 'Copied' : label}
    </button>
  );
}

const input =
  'mt-2 w-full rounded-2xl border-2 border-plum/15 bg-white px-4 py-3 text-base text-plum placeholder:text-plum/35 transition-colors focus:border-plum focus:outline-none';

/** "I've paid": the details an admin needs to find the payment on the MoMo / bank statement. */
export function PaymentForm({
  reference,
  accessKey,
  submitted,
  defaults,
}: {
  reference: string;
  accessKey: string;
  submitted: boolean;
  defaults: { payerName: string; payerNumber: string; paymentRef: string };
}) {
  const [state, action, pending] = useActionState<PaymentState, FormData>(submitPayment.bind(null, reference, accessKey), {
    status: submitted ? 'sent' : 'idle',
    message: submitted ? 'We’ve got your payment details and we’re checking them.' : '',
  });
  const [editing, setEditing] = useState(false);

  if (state.status === 'sent' && !editing) {
    return (
      <div className="flex items-start gap-4 rounded-2xl bg-pine/10 p-5" role="status">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-pine text-cream">
          <Icon icon={CheckmarkCircle02Icon} size={22} />
        </span>
        <div>
          <p className="font-bold">Payment details received</p>
          <p className="text-plum/75">{state.message} Your tickets will arrive by email, and they’ll show on this page too.</p>
          <button type="button" onClick={() => setEditing(true)} className="mt-2 text-sm font-bold underline underline-offset-4">
            Made a mistake? Edit the details
          </button>
        </div>
      </div>
    );
  }

  return (
    <form action={action} onSubmit={() => setEditing(false)}>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-bold">
            Paid from (name) <span className="text-tomato">*</span>
          </span>
          <input name="payerName" required maxLength={100} defaultValue={defaults.payerName} placeholder="Name on the MoMo or bank account" className={input} />
        </label>
        <label className="block">
          <span className="text-sm font-bold">
            Paid from (number) <span className="text-tomato">*</span>
          </span>
          <input name="payerNumber" required maxLength={40} defaultValue={defaults.payerNumber} placeholder="MoMo number or account" className={input} />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-sm font-bold">
            Transaction ID <span className="text-tomato">*</span>
          </span>
          <input
            name="paymentRef"
            required
            maxLength={60}
            defaultValue={defaults.paymentRef}
            autoComplete="off"
            spellCheck={false}
            placeholder="From your MoMo SMS or bank receipt"
            className={`${input} font-bold tracking-wide`}
          />
        </label>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xs text-sm text-plum/65">Only send this after you’ve paid.</p>
        <button type="submit" disabled={pending} className="btn ml-auto bg-plum text-cream shadow-[4px_5px_0_var(--color-tomato)] disabled:opacity-60">
          {pending ? 'Sending…' : 'I’ve paid'} <Icon icon={SentIcon} size={18} />
        </button>
      </div>
      <p role="status" aria-live="polite" className="mt-3 text-sm font-semibold text-tomato">
        {state.status === 'error' ? state.message : ''}
      </p>
    </form>
  );
}
