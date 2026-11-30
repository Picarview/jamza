'use client';

import { useEffect, useState } from 'react';
import { Alert02Icon, CheckmarkCircle02Icon, UserCheck01Icon } from '@hugeicons/core-free-icons';
import { adminClient } from '@/admin/supabase';
import { Icon } from '../Icon';

type Result = { result: 'ok' | 'already' | 'invalid'; checkedInAt?: string };

const time = (iso?: string) =>
  iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) : '';

/**
 * Door staff: scan a ticket QR with the phone camera, which opens this page. If the phone is signed
 * in to the admin, a big "Admit" button appears. Buyers never see it.
 */
export function CheckInPanel({ code }: { code: string }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const db = adminClient();
    if (!db) return;
    (async () => {
      const { data } = await db.auth.getSession();
      if (!data.session) return;
      const { data: ok } = await db.rpc('jamza_is_admin');
      setIsAdmin(ok === true);
    })();
  }, []);

  if (!isAdmin) return null;

  const admit = async () => {
    setBusy(true);
    setError('');
    const { data, error } = await adminClient()!.rpc('jamza_check_in', { p_code: code });
    setBusy(false);
    if (error) return setError(error.message);
    setResult(data as Result);
  };

  return (
    <div className="mt-6 rounded-[2rem] border-2 border-lime/60 bg-black/40 p-6 text-cream">
      <p className="eyebrow text-lime">Door check-in</p>
      {!result ? (
        <button type="button" onClick={admit} disabled={busy} className="btn mt-4 w-full justify-center bg-lime py-5 text-xl text-black shadow-[4px_5px_0_#000] disabled:opacity-60">
          <Icon icon={UserCheck01Icon} size={24} /> {busy ? 'Checking…' : 'Admit one'}
        </button>
      ) : result.result === 'ok' ? (
        <p className="mt-4 flex items-center gap-3 rounded-2xl bg-lime p-5 text-xl font-black text-black" role="status">
          <Icon icon={CheckmarkCircle02Icon} size={28} /> Admitted at {time(result.checkedInAt)}
        </p>
      ) : (
        <p className="mt-4 flex items-center gap-3 rounded-2xl bg-tomato p-5 text-xl font-black text-cream" role="alert">
          <Icon icon={Alert02Icon} size={28} />
          {result.result === 'already' ? `Already used at ${time(result.checkedInAt)}` : 'Not a valid ticket'}
        </p>
      )}
      {error && <p className="mt-3 text-sm font-semibold text-tomato">{error}</p>}
    </div>
  );
}
