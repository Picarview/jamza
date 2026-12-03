/** Off-site links (e.g. the ticketing partner) open in a new tab. */
export const isExternal = (url: string | null | undefined) => Boolean(url && /^https?:\/\//.test(url));
export const linkProps = (url: string | null | undefined) =>
  isExternal(url) ? ({ target: '_blank', rel: 'noopener noreferrer' } as const) : {};
