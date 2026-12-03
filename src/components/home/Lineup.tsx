import type { LineupArtist } from '@/content/lineup';
import { Reveal } from '../Reveal';
import { NameBilling } from './NameBilling';

/** Festival-poster billing: main artists big, special guests below. Each name opens the artist's page. */
export function Lineup({ artists }: { artists: LineupArtist[] }) {
  const main = artists.filter((a) => a.tier === 'main');
  const guests = artists.filter((a) => a.tier === 'guest');

  return (
    <section id="lineup" aria-labelledby="lineup-title" className="relative overflow-hidden bg-night py-28">
      <div className="absolute left-1/2 top-1/2 size-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-plum/40 blur-[140px]" />
      <div className="relative mx-auto max-w-6xl px-4 text-center sm:px-6">
        <Reveal>
          <p className="eyebrow text-gold">On stage · Women in the arts</p>
          <h2 id="lineup-title" className="display mt-4 text-6xl sm:text-7xl">
            The Lineup
          </h2>
        </Reveal>

        {artists.length ? (
          <>
            <div className="mt-14">
              <NameBilling people={main.length ? main : artists} />
            </div>
            {guests.length > 0 && (
              <div className="mt-20">
                <Reveal>
                  <p className="flex items-center justify-center gap-4 text-gold">
                    <span className="h-px w-12 bg-gold/40" />
                    <span className="display text-3xl sm:text-4xl">Special guests</span>
                    <span className="h-px w-12 bg-gold/40" />
                  </p>
                </Reveal>
                <div className="mt-8">
                  <NameBilling people={guests} size="guest" showRole />
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="mt-14">
            <ul className="flex flex-wrap justify-center gap-3" aria-hidden>
              {['w-56', 'w-40', 'w-64', 'w-36', 'w-48', 'w-44', 'w-60'].map((w, i) => (
                <li key={i} className={`glass h-14 rounded-full ${w} animate-pulse`} style={{ animationDelay: `${i * 0.2}s` }} />
              ))}
            </ul>
            <p className="display mt-10 text-4xl text-gold sm:text-5xl">Lineup drops soon…</p>
            <p className="mt-3 text-lavender">Female artists, musicians, poets, a live band and DJs. Names landing here first.</p>
          </div>
        )}
      </div>

    </section>
  );
}
