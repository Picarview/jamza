import 'server-only';
import nodemailer, { type SendMailOptions, type Transporter } from 'nodemailer';
import QRCode from 'qrcode';
import { festival } from '@/content/festival';
import { payments } from '@/content/payments';
import { siteUrl } from './site';

/**
 * Ticket emails, sent from the festival's Gmail account (GMAIL_USER + GMAIL_APP_PASSWORD, an
 * App Password from the Google account's security settings). Without those, emails are skipped
 * and the buyer still has their order page link; the admin can resend once email is set up.
 */
let transport: Transporter | null | undefined;

function mailer(): Transporter | null {
  if (transport !== undefined) return transport;
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
  transport = user && pass ? nodemailer.createTransport({ service: 'gmail', auth: { user, pass } }) : null;
  return transport;
}

export const emailConfigured = () => mailer() !== null;

export type OrderEmail = {
  reference: string;
  accessKey: string;
  name: string;
  email: string;
  ticketName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  total: number;
};

const money = (n: number) => `${festival.currency} ${Number.isInteger(n) ? n : n.toFixed(2)}`;
export const orderLink = (reference: string, key: string) => `${siteUrl}/order/${reference}?k=${key}`;
export const ticketLink = (code: string) => `${siteUrl}/t/${code}`;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Shared layout: plum header, cream card. Inline styles only (email clients). */
function layout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f3ece4;font-family:Helvetica,Arial,sans-serif;color:#2a0838">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
  <div style="background:#580e79;border-radius:20px 20px 0 0;padding:28px 28px 22px;color:#fff9f3">
    <div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;opacity:.75">${esc(festival.name)} ${festival.edition}</div>
    <div style="font-size:28px;font-weight:800;margin-top:6px">${title}</div>
  </div>
  <div style="background:#fff9f3;border-radius:0 0 20px 20px;padding:28px">${body}</div>
  <p style="font-size:12px;color:#7a6a80;text-align:center;margin-top:18px">
    ${esc(festival.dateLabel)} · ${esc(festival.venue ?? '')}, ${esc(festival.city)}<br>
    Questions? Reply to this email or write to ${esc(festival.email)}
  </p>
</div></body></html>`;
}

const button = (href: string, label: string) =>
  `<a href="${href}" style="display:inline-block;background:#580e79;color:#fff9f3;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:999px">${label}</a>`;

function summary(o: OrderEmail) {
  const row = (k: string, v: string, bold = false) =>
    `<tr><td style="padding:6px 0;color:#7a6a80">${k}</td><td style="padding:6px 0;text-align:right;${bold ? 'font-weight:800;font-size:18px' : ''}">${v}</td></tr>`;
  return `<table style="width:100%;border-collapse:collapse;margin:18px 0;border-top:1px solid #e6dbe9;border-bottom:1px solid #e6dbe9">
    ${row('Order', esc(o.reference))}
    ${row('Tickets', `${o.quantity} × ${esc(o.ticketName)} (${money(o.unitPrice)})`)}
    ${o.discount > 0 ? row('Group discount', `− ${money(o.discount)}`) : ''}
    ${row('Total', money(o.total), true)}
  </table>`;
}

function paymentDetails() {
  const parts: string[] = [];
  if (payments.momo) {
    parts.push(`<p style="margin:0 0 10px"><b>${esc(payments.momo.network)}</b><br>${esc(payments.momo.number)} · ${esc(payments.momo.name)}${
      payments.momo.merchantId ? `<br>Merchant ID: ${esc(payments.momo.merchantId)}` : ''
    }</p>`);
  }
  if (payments.bank) {
    parts.push(`<p style="margin:0 0 10px"><b>${esc(payments.bank.bank)}</b><br>${esc(payments.bank.accountName)}<br>Account: ${esc(payments.bank.accountNumber)}${
      payments.bank.branch ? `<br>Branch: ${esc(payments.bank.branch)}` : ''
    }</p>`);
  }
  return parts.join('');
}

async function send(to: string, subject: string, html: string, attachments?: SendMailOptions['attachments']) {
  const m = mailer();
  if (!m) return false;
  await m.sendMail({
    from: `"${festival.name}" <${process.env.GMAIL_USER}>`,
    replyTo: festival.email,
    to,
    subject,
    html,
    attachments,
  });
  return true;
}

/** Sent when an order is placed: how much, where to pay, and the link to confirm payment. */
export function sendOrderPlaced(o: OrderEmail) {
  const link = orderLink(o.reference, o.accessKey);
  return send(
    o.email,
    `Your JAMZA! order ${o.reference} — how to pay`,
    layout(
      'Almost there!',
      `<p>Hi ${esc(o.name)}, thanks for your order. Here’s how to finish it.</p>
      ${summary(o)}
      <p style="font-weight:700;margin-bottom:8px">1. Send ${money(o.total)} to:</p>
      ${paymentDetails()}
      <p>Use <b>${esc(o.reference)}</b> as the payment reference.</p>
      <p style="font-weight:700;margin:18px 0 8px">2. Tell us you’ve paid</p>
      <p>Open your order and enter the transaction ID. We’ll check it and email your tickets ${esc(payments.confirmWithin)}.</p>
      <p style="margin:22px 0">${button(link, 'Open my order')}</p>
      <p style="font-size:13px;color:#7a6a80">Keep this email: the button is your private link to your order.</p>`,
    ),
  );
}

/** Sent when an admin confirms payment: receipt plus one QR ticket per person. */
export async function sendTickets(o: OrderEmail, tickets: { code: string; seat: number }[]) {
  const attachments = await Promise.all(
    tickets.map(async (t) => ({
      filename: `jamza-ticket-${t.seat}.png`,
      content: await QRCode.toBuffer(ticketLink(t.code), { width: 360, margin: 1, color: { dark: '#2a0838', light: '#ffffff' } }),
      cid: `qr-${t.code}`,
    })),
  );
  const cards = tickets
    .map(
      (t) => `<div style="border:2px dashed #d8c7de;border-radius:16px;padding:18px;margin:14px 0;text-align:center">
        <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#7a6a80">Ticket ${t.seat} of ${tickets.length} · ${esc(o.ticketName)}</div>
        <img src="cid:qr-${t.code}" width="180" height="180" alt="Ticket QR code" style="display:block;margin:12px auto">
        <div style="font-family:monospace;font-size:16px;letter-spacing:2px;font-weight:700">${t.code}</div>
        <div style="margin-top:10px"><a href="${ticketLink(t.code)}" style="color:#580e79;font-weight:700">Open ticket</a></div>
      </div>`,
    )
    .join('');
  return send(
    o.email,
    `Your JAMZA! tickets — ${o.reference}`,
    layout(
      'You’re in! 🎄',
      `<p>Hi ${esc(o.name)}, we’ve received your payment. Here’s your receipt and your ${tickets.length === 1 ? 'ticket' : 'tickets'}.</p>
      ${summary(o)}
      <p style="margin:0"><b>Paid in full.</b> Show ${tickets.length === 1 ? 'this QR code' : 'one QR code per person'} at the gate. Each code works once.</p>
      ${cards}
      <p style="margin:22px 0">${button(orderLink(o.reference, o.accessKey), 'View my order')}</p>`,
    ),
    attachments,
  );
}

/** Sent when an admin rejects a payment. */
export function sendRejected(o: OrderEmail, reason: string | null) {
  return send(
    o.email,
    `About your JAMZA! order ${o.reference}`,
    layout(
      'We couldn’t confirm your payment',
      `<p>Hi ${esc(o.name)}, we couldn’t match a payment to order <b>${esc(o.reference)}</b>.</p>
      ${reason ? `<p style="background:#f3ece4;border-radius:12px;padding:12px 14px">${esc(reason)}</p>` : ''}
      <p>If you’ve paid, reply to this email with your transaction ID and we’ll sort it out.</p>
      <p style="margin:22px 0">${button(orderLink(o.reference, o.accessKey), 'Open my order')}</p>`,
    ),
  );
}
