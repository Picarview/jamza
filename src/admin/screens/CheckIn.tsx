'use client';

import { useRef, useState } from 'react';
import { Alert02Icon, CheckmarkCircle02Icon, QrCodeIcon, UserCheck01Icon } from '@hugeicons/core-free-icons';
import { Icon } from '@/components/Icon';
import { adminClient } from '../supabase';
import { useAdmin } from '../store';
import { Card, PageTitle } from '../ui';

type Result = {
  result: 'ok' | 'already' | 'invalid';
  name?: string;
  ticketName?: string;
  seat?: number;
  quantity?: number;
  reference?: string;
  checkedInAt?: string;
};

const time = (iso?: string) =>
  iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) : '';

/** Gate check-in by ticket code, for when a QR won't scan. Scanning a QR opens the ticket page, which has its own Admit button. */
export function CheckIn() {
  const { mode } = useAdmin();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const field = useRef<HTMLInputElement>(null);

  const admit = async (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase().replace(/[^A-F0-9]/g, '');
    if (c.length !== 12) return setError('Ticket codes are 12 characters (letters A–F and numbers).');
    setBusy(true);
    setError('');
    const { data, error } = await adminClient()!.rpc('jamza_check_in', { p_code: c });
    setBusy(false);
    if (error) return setError(error.message);
    setResult(data as Result);
    setCode('');
    field.current?.focus();
  };

  if (mode !== 'supabase') {
    return (
      <>
        <PageTitle title="Check-in" />
        <Card className="mt-8 p-8">
          <p className="display text-3xl">Needs the live database</p>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageTitle title="Check-in" intro="Let people in at the gate. Each ticket works once." />

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <p className="flex items-center gap-2 font-bold">
            <Icon icon={QrCodeIcon} size={20} /> Fastest: scan the QR
          </p>
          <p className="mt-2 text-plum/70">
            Point your phone camera at the buyer’s QR code and open the link. While you’re signed in here on the same phone, the ticket page shows a big{' '}
            <b>Admit one</b> button.
          </p>
        </Card>

        <Card className="p-6">
          <form onSubmit={admit}>
            <label className="block">
              <span className="font-bold">Or type the ticket code</span>
              <input
                ref={field}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={20}
                autoComplete="off"
                spellCheck={false}
                placeholder="e.g. 3F9A12C0B7DE"
                className="mt-2 w-full rounded-2xl border-2 border-plum/15 bg-white px-4 py-3 font-mono text-xl font-bold tracking-[0.2em] focus:border-plum focus:outline-none"
              />
            </label>
            <button type="submit" disabled={busy} className="btn mt-4 w-full justify-center bg-plum text-cream shadow-[4px_5px_0_var(--color-tomato)] disabled:opacity-60">
              <Icon icon={UserCheck01Icon} size={20} /> {busy ? 'Checking…' : 'Admit'}
            </button>
            {error && <p className="mt-3 text-sm font-semibold text-tomato">{error}</p>}
          </form>
        </Card>
      </div>

      {result && (
        <div
          role={result.result === 'ok' ? 'status' : 'alert'}
          className={`mt-6 flex items-start gap-4 rounded-[2rem] p-6 ${result.result === 'ok' ? 'bg-lime text-black' : 'bg-tomato text-cream'}`}
        >
          <Icon icon={result.result === 'ok' ? CheckmarkCircle02Icon : Alert02Icon} size={34} className="shrink-0" />
          <div>
            <p className="display text-4xl">
              {result.result === 'ok' ? 'Admit one' : result.result === 'already' ? `Already used at ${time(result.checkedInAt)}` : 'Not a valid ticket'}
            </p>
            {result.name && (
              <p className="mt-1 text-lg font-semibold">
                {result.name} · {result.ticketName} · ticket {result.seat} of {result.quantity} · {result.reference}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
