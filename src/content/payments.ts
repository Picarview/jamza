/**
 * Where buyers send ticket money. Payments go straight to the organisers; an admin confirms each
 * one in the admin portal (Orders), which emails the buyer their receipt and tickets.
 *
 * Online ticket sales stay closed until at least one payment method below is filled in.
 */
export type MomoAccount = { network: string; number: string; name: string; merchantId?: string };
export type BankAccount = { bank: string; accountName: string; accountNumber: string; branch?: string };

export const payments = {
  momo: null as MomoAccount | null, // TODO e.g. { network: 'MTN MoMo', number: '024 000 0000', name: 'Account name' }
  bank: null as BankAccount | null, // TODO e.g. { bank: 'GCB', accountName: '…', accountNumber: '…', branch: '…' }
  // How long we aim to take to confirm a payment (shown to buyers).
  confirmWithin: 'within 24 hours',
};

export const ticketSalesOpen = Boolean(payments.momo || payments.bank);
