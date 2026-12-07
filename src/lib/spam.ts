/**
 * Contact-form spam: SEO / web design / "explainer video" pitches and the like.
 *
 * Used on the server (new messages get a "[Likely spam]" subject) and in the admin inbox (older
 * messages are flagged too). Nothing is deleted: likely spam is just tucked into its own filter,
 * so a real message caught by mistake is never lost.
 */
export const SPAM_PREFIX = '[Likely spam] ';

const phrases = [
  'seo',
  'search engine',
  'backlink',
  'ranking',
  'rank higher',
  'first page of google',
  'google first page',
  'page 1 of google',
  'web design',
  'website design',
  'redesign your website',
  'web development',
  'website traffic',
  'more traffic',
  'leads',
  'lead generation',
  'appointment setting',
  'explainer video',
  'engaging video',
  'animated video',
  'video to explain',
  'i just visited',
  'i was on your website',
  'i came across your website',
  'i found your website',
  'checked out your website',
  'digital marketing',
  'marketing agency',
  'social media management',
  'outsourc',
  'virtual assistant',
  'guest post',
  'sponsored post',
  'crypto',
  'bitcoin',
  'casino',
  'business loan',
  'unsubscribe',
  'opt out',
  'reply "stop"',
  "reply 'stop'",
  'reply stop',
  'not interested? just reply',
];

/** A rough score: pitches stack several signals; a genuine message rarely hits more than one. */
export function spamScore(subject: string, body: string, name = '') {
  const text = `${name}\n${subject}\n${body}`.toLowerCase();
  let score = 0;
  for (const p of phrases) {
    const hit = p === 'seo' ? /\bseo\b/.test(text) : text.includes(p);
    if (hit) score += 2;
  }
  if (/(\$\s?\d|\busd\b|\bdollars?\b)/.test(text)) score += 2; // prices in dollars (tickets are in cedis)
  if (/jamzafestival\.com|jamza\.vercel\.app/.test(text)) score += 1; // "I just visited <our site>"
  const links = text.match(/https?:\/\/|www\./g)?.length ?? 0;
  if (links >= 1) score += 1;
  if (links >= 3) score += 2;
  return score;
}

export const looksLikeSpam = (subject: string, body: string, name = '') =>
  subject.startsWith(SPAM_PREFIX) || spamScore(subject, body, name) >= 4;

/** Prefix the subject of likely spam (keeps it within the 160-character limit). */
export const markSubject = (subject: string, spam: boolean) => (spam ? `${SPAM_PREFIX}${subject}`.slice(0, 160) : subject);

/** Submitted faster than a person can fill a form in (the form stamps when it was opened). */
export function tooFast(openedAt: FormDataEntryValue | null, minMs = 2500) {
  const t = Number(openedAt);
  return Number.isFinite(t) && t > 0 && Date.now() - t < minMs;
}
