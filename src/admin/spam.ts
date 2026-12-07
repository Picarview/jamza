import { looksLikeSpam } from '@/lib/spam';
import type { Message } from './types';

/** Likely spam (sales pitches, bots): kept, but out of the main inbox and unread counts. */
export const isSpam = (m: Message) => m.kind !== 'voucher' && looksLikeSpam(m.subject, m.body, m.name);
