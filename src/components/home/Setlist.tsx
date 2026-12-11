import Image from 'next/image';
import Link from 'next/link';
import { Download04Icon, SnowflakeIcon } from '@hugeicons/core-free-icons';
import { festival } from '@/content/festival';
import { setlist, setlistPoster, type Performer } from '@/content/setlist';
import { brand } from '../Brand';
import { Icon } from '../Icon';
import { Reveal } from '../Reveal';

function Names({ people }: { people: Performer[] }) {
  return (
    <>
      {people.map((person, i) => (
        <span key={person.name}>
          {i > 0 && (i === people.length - 1 ? ' & ' : ', ')}
          {person.slug ? (
            <Link href={`/${person.slug}`} className="underline decoration-gold/40 underline-offset-4 transition-colors hover:text-gold hover:decoration-gold">
              {person.name}
            </Link>
          ) : (
            person.name
          )}
        </span>
      ))}
    </>
  );
}

/** The Concert's Christmas setlist: the song list (linked to the artists) beside the official poster. */
export function Setlist() {
  const concert = festival.acts.find((a) => a.id === 'concert');
  return (
    <section id="setlist" aria-labelledby="setlist-title" className="relative overflow-hidden bg-[linear-gradient(170deg,#2a0838_0%,#430a5e_55%,#7a1aa3_100%)] py-24 sm:py-28">
      <div className="absolute -left-24 bottom-0 size-[26rem] rounded-full bg-ember/20 blur-[130px]" />
      <div className="relative mx-auto grid max-w-6xl items-start gap-12 px-4 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <div>
          <Reveal>
            <p className="eyebrow text-gold">The Concert{concert ? ` · ${concert.time}` : ''}</p>
            <h2 id="setlist-title" className="display mt-4 text-6xl leading-[0.9] sm:text-7xl">
              Christmas Setlist
            </h2>
            <p className="mt-4 max-w-md text-lg text-cream/80">Nine Christmas classics, reimagined live by the {brand('JAMZA!')} artists.</p>
          </Reveal>

          <ol className="mt-10 space-y-3">
            {setlist.map((item, i) => (
              <li key={item.song}>
                <Reveal delay={Math.min(i, 8) * 0.04}>
                  <div className="glass flex items-start gap-4 rounded-2xl px-5 py-4">
                    <span className="mt-1 flex shrink-0 items-center gap-1.5 text-gold">
                      <Icon icon={SnowflakeIcon} size={16} />
                      <span className="w-5 text-sm font-bold tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                    </span>
                    <span>
                      <span className="headline block text-xl uppercase leading-tight sm:text-2xl">{item.song}</span>
                      <span className="mt-1 block font-semibold text-cream/80">
                        <Names people={item.performers} />
                        {item.featuring && (
                          <span className="text-cream/60">
                            {' '}
                            ft. <Names people={item.featuring} />
                          </span>
                        )}
                      </span>
                    </span>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>

        <Reveal delay={0.1} rotate={4} className="lg:sticky lg:top-28">
          <div className="rotate-2 overflow-hidden rounded-[2rem] border-[7px] border-peach shadow-[14px_18px_0_rgb(0_0_0/0.35)]">
            <Image
              src={setlistPoster.src}
              alt="The JAMZA! Christmas Setlist poster for The Concert"
              width={setlistPoster.width}
              height={setlistPoster.height}
              sizes="(min-width: 1024px) 26rem, 92vw"
              className="h-auto w-full"
            />
          </div>
          <a
            href={setlistPoster.src}
            download="jamza-christmas-setlist.webp"
            className="btn btn-cream mx-auto mt-8 flex w-fit"
          >
            <Icon icon={Download04Icon} size={18} /> Save the setlist
          </a>
        </Reveal>
      </div>
    </section>
  );
}
