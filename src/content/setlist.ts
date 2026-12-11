/**
 * The Concert's Christmas setlist (from the official setlist poster, 10 Dec).
 * Performers with a `slug` link to their page; others (e.g. the AJL Band) are plain text.
 */
export type Performer = { name: string; slug?: string };

const p = {
  mvssy: { name: 'MVSSY', slug: 'mvssy' },
  currie: { name: 'Currie', slug: 'currie' },
  makayy: { name: 'Makayy', slug: 'makayy' },
  ami: { name: 'Ami Tamakloe', slug: 'ami' },
  sea: { name: 'Sea the UFO', slug: 'sea' },
  riaboss: { name: 'Riaboss', slug: 'riaboss' },
  susan: { name: 'Susan Augustt', slug: 'susan-augustt' },
  jahzara: { name: 'Jahzara', slug: 'jahzara' },
  ajl: { name: 'AJL Band' },
} satisfies Record<string, Performer>;

export const setlist: { song: string; performers: Performer[]; featuring?: Performer[] }[] = [
  { song: 'O Holy Night', performers: [p.mvssy, p.currie, p.makayy] },
  { song: 'Little Drummer Girl', performers: [p.ami], featuring: [p.ajl] },
  { song: 'Silent Night', performers: [p.sea, p.riaboss, p.susan] },
  { song: 'The First Noel', performers: [p.mvssy], featuring: [p.ajl] },
  { song: 'O Come, All Ye Faithful', performers: [p.riaboss] },
  { song: 'O Come, O Come Emmanuel', performers: [p.mvssy, p.ami] },
  { song: 'Everyday Is Christmas', performers: [p.currie, p.susan] },
  { song: 'Rocking Around the Christmas Tree', performers: [p.jahzara] },
  { song: 'Have Yourself a Merry Little Christmas', performers: [p.sea, p.makayy] },
];

export const setlistPoster = { src: '/images/festival/setlist.webp', width: 1080, height: 1350 };
