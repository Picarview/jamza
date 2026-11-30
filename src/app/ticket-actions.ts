'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { ticketSalesOpen } from '@/content/payments';
import { emailConfigured, sendOrderPlaced, sendRejected, sendTickets, type OrderEmail } from '@/lib/email';
import { readPublicConfig } from '@/lib/env';
import { getPublicClient } from '@/lib/supabase';

export type CheckoutState = { status: 'idle' | 'error'; message: string };
export type PaymentState = { status: 'idle' | 'sent' | 'error'; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REF = /^JMZ-[A-Z0-9]{5}$/;

/** Messages raised by our own database functions (P0001 / 22023) are written for buyers. */
function friendly(error: { code?: string; message?: string }) {
  if ((error.code === 'P0001' || error.code === '22023') && error.message) return error.message;
  return 'That didn’t go through. Please try again, or email us.';
}

/* ---------- Buyer: place an order ---------- */

export async function createOrder(_: CheckoutState, form: FormData): Promise<CheckoutState> {
  if (!ticketSalesOpen) return { status: 'error', message: 'Ticket sales open very soon.' };
  if (String(form.get('website') ?? '').trim()) return { status: 'error', message: 'Please try again.' }; // honeypot
  const get = (k: string) => String(form.get(k) ?? '').trim();
  const type = get('type');
  const quantity = Number(get('quantity'));
  const name = get('name');
  const email = get('email').toLowerCase();
  const phone = get('phone');
  const code = get('code').toUpperCase().replace(/\s+/g, '');

  if (!/^[a-z0-9-]{1,40}$/.test(type)) return { status: 'error', message: 'Choose a ticket.' };
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) return { status: 'error', message: 'Choose between 1 and 10 tickets.' };
  if (!name || name.length > 100) return { status: 'error', message: 'Please enter your full name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return { status: 'error', message: 'That email address doesn’t look right.' };
  if (phone.length < 3 || phone.length > 30) return { status: 'error', message: 'Please enter your phone or WhatsApp number.' };
  if (code && !/^[A-Z0-9-]{4,24}$/.test(code)) return { status: 'error', message: 'That code doesn’t look right.' };

  const client = getPublicClient();
  if (!client) return { status: 'error', message: 'Tickets can’t be ordered right now. Please email us.' };
  const { data, error } = await client
    .rpc('jamza_create_order', { p_type: type, p_quantity: quantity, p_name: name, p_email: email, p_phone: phone, p_code: code || null })
    .single<{ reference: string; access_key: string; total: number }>();
  if (error || !data) return { status: 'error', message: error ? friendly(error) : 'Please try again.' };

  // The email is a convenience; the order page link (where we redirect) works without it.
  try {
    const order = await client.rpc('jamza_get_order', { p_reference: data.reference, p_key: data.access_key });
    if (order.data) await sendOrderPlaced(toEmail(order.data as Record<string, unknown>, data.access_key));
  } catch (e) {
    console.error('Order email failed:', (e as Error).message);
  }
  redirect(`/order/${data.reference}?k=${data.access_key}&new=1`);
}

/* ---------- Buyer: "I've paid" ---------- */

export async function submitPayment(reference: string, key: string, _: PaymentState, form: FormData): Promise<PaymentState> {
  if (!REF.test(reference) || !UUID.test(key)) return { status: 'error', message: 'This order link isn’t valid.' };
  const get = (k: string) => String(form.get(k) ?? '').trim();
  const payerName = get('payerName');
  const payerNumber = get('payerNumber');
  const paymentRef = get('paymentRef');
  if (!payerName || payerName.length > 100) return { status: 'error', message: 'Enter the name the payment was sent from.' };
  if (payerNumber.length < 3 || payerNumber.length > 40) return { status: 'error', message: 'Enter the number or account the payment was sent from.' };
  if (paymentRef.length < 4 || paymentRef.length > 60) return { status: 'error', message: 'Enter the transaction ID from your payment message.' };

  const client = getPublicClient();
  if (!client) return { status: 'error', message: 'Please try again later, or email us.' };
  const { data, error } = await client.rpc('jamza_submit_payment', {
    p_reference: reference,
    p_key: key,
    p_payer_name: payerName,
    p_payer_number: payerNumber,
    p_payment_ref: paymentRef,
  });
  if (error) return { status: 'error', message: friendly(error) };
  const outcomes: Record<string, PaymentState> = {
    ok: { status: 'sent', message: 'Thanks! We’ll check your payment and email your tickets.' },
    duplicate: { status: 'error', message: 'That transaction ID is already on another order. Check it and try again.' },
    confirmed: { status: 'sent', message: 'This order is already confirmed. Your tickets are below.' },
    'not-found': { status: 'error', message: 'We couldn’t find this order.' },
  };
  return outcomes[String(data)] ?? { status: 'error', message: 'Please try again.' };
}

/* ---------- Admin: confirm / reject / resend ---------- */

export type AdminOrderResult = { ok: boolean; message: string; emailed?: boolean };

/** A Supabase client acting as the signed-in admin (row-level security decides what it can do). */
function asUser(accessToken: string) {
  const { url, key } = readPublicConfig();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

function toEmail(o: Record<string, unknown>, accessKey: string): OrderEmail {
  return {
    reference: String(o.reference),
    accessKey,
    name: String(o.name),
    email: String(o.email),
    ticketName: String(o.ticketName ?? o.ticket_type ?? 'Ticket'),
    quantity: Number(o.quantity),
    unitPrice: Number(o.unitPrice ?? o.unit_price),
    discount: Number(o.discount ?? 0),
    total: Number(o.total),
  };
}

export async function adminOrderAction(
  accessToken: string,
  orderId: string,
  action: 'confirm' | 'reject' | 'resend',
  reason?: string,
): Promise<AdminOrderResult> {
  if (typeof accessToken !== 'string' || accessToken.length > 4096 || !UUID.test(orderId)) return { ok: false, message: 'Invalid request.' };
  let db;
  try {
    db = asUser(accessToken);
  } catch {
    return { ok: false, message: 'The database isn’t configured.' };
  }

  if (action === 'confirm') {
    const { data, error } = await db.rpc('jamza_confirm_order', { p_id: orderId });
    if (error) return { ok: false, message: error.code === '42501' ? 'Your account isn’t allowed to do that.' : error.message };
    if (data === 'not-found') return { ok: false, message: 'Order not found.' };
  } else if (action === 'reject') {
    const { data, error } = await db.rpc('jamza_reject_order', { p_id: orderId, p_reason: (reason ?? '').slice(0, 300) });
    if (error) return { ok: false, message: error.code === '42501' ? 'Your account isn’t allowed to do that.' : error.message };
    if (data === 'confirmed') return { ok: false, message: 'This order is already confirmed.' };
    if (data === 'not-found') return { ok: false, message: 'Order not found.' };
  }

  // Load the order as the admin, then email the buyer.
  const { data: order, error } = await db
    .from('jamza_orders')
    .select('*, type:jamza_ticket_types(name), tickets:jamza_tickets(code, seat)')
    .eq('id', orderId)
    .single();
  if (error || !order) return { ok: false, message: error?.message ?? 'Order not found.' };
  const mail = toEmail({ ...order, ticketName: (order.type as { name?: string } | null)?.name }, String(order.access_key));

  const done = action === 'reject' || order.status === 'rejected' ? 'Rejected.' : 'Confirmed.';
  if (!emailConfigured()) return { ok: true, emailed: false, message: `${done} Email isn’t set up yet, so share the buyer’s order link with them.` };
  try {
    if (order.status === 'confirmed') {
      const tickets = ((order.tickets ?? []) as { code: string; seat: number }[]).sort((a, b) => a.seat - b.seat);
      await sendTickets(mail, tickets);
    } else if (order.status === 'rejected') {
      await sendRejected(mail, order.reject_reason ?? null);
    } else {
      await sendOrderPlaced(mail);
    }
    await db.from('jamza_orders').update({ email_sent_at: new Date().toISOString() }).eq('id', orderId);
    return { ok: true, emailed: true, message: `${action === 'resend' ? 'Email sent again.' : `${done} The buyer has been emailed.`}` };
  } catch (e) {
    console.error('Order email failed:', (e as Error).message);
    return { ok: true, emailed: false, message: `${done} But the email didn’t send — try “Resend email”.` };
  }
}
