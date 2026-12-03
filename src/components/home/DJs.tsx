import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight01Icon, Clock01Icon, HeadphonesIcon } from '@hugeicons/core-free-icons';
import { festival } from '@/content/festival';
import type { LineupArtist } from '@/content/lineup';
import { brand } from '../Brand';
import { Icon } from '../Icon';
import { Reveal } from '../Reveal';

/** The After Party DJs. Each card opens the DJ's own page, like the artists. */
export function DJs({ djs }: { djs: LineupArtist[] }) {
  const afterParty = festival.acts.find((a) => a.id === 'after-party');
  const tilt = [-2, 1.5, -1, 2];
  return (
    <section id="djs" aria-labelledby="djs-title" className="relative overflow-hidden bg-[linear-gradient(160deg,#7a1aa3_0%,#430a5e_55%,#12031c_100%)] py-28">
      <div className="absolute -right-24 top-10 size-[28rem] rounded-full bg-ember/25 blur-[130px]" />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal>
          <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
            <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2">
              <Icon icon={HeadphonesIcon} size={18} /> The After Party
            </span>
            {afterParty && (
              <span className="inline-flex items-center gap-2 rounded-full bg-black/25 px-4 py-2 tabular-nums">
                <Icon icon={Clock01Icon} size={16} /> {afterParty.time}
              </span>
            )}
          </p>
          <h2 id="djs-title" className="display mt-6 text-6xl sm:text-7xl">
            On the decks
          </h2>
          <p className="mt-4 max-w-xl text-lg text-cream/80">Women and nonbinary DJs from Accra’s scene, keeping the floor moving into the early hours.</p>
        </Reveal>

        <ul className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {djs.map((dj, i) => {
            const photo = dj.photos[0];
            return (
              <li key={dj.id}>
                <Reveal delay={i * 0.08} rotate={tilt[i % tilt.length]}>
                  <Link
                    href={`/${dj.slug}`}
                    className="group block overflow-hidden rounded-[2rem] bg-cream text-plum shadow-[10px_14px_0_rgb(0_0_0/0.35)] transition-transform duration-500 ease-[var(--ease-spring)] hover:-translate-y-2"
                  >
                    {photo ? (
                      <div className="overflow-hidden">
                        <Image
                          src={photo.src}
                          alt={`${dj.name}`}
                          width={photo.width}
                          height={photo.height}
                          sizes="(min-width: 1024px) 22rem, (min-width: 640px) 45vw, 92vw"
                          className="aspect-[4/5] h-auto w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                        />
                      </div>
                    ) : (
                      <div className="grid aspect-[4/5] place-items-center bg-plum text-cream">
                        <Icon icon={HeadphonesIcon} size={64} />
                      </div>
                    )}
                    <div className="flex items-end justify-between gap-4 p-6">
                      <div>
                        <p className="display text-4xl leading-none">{brand(dj.name)}</p>
                        <p className="mt-2 text-sm font-semibold text-plum/65">{brand(dj.role)}</p>
                      </div>
                      <Icon icon={ArrowUpRight01Icon} size={22} className="shrink-0 transition-transform group-hover:-translate-y-1 group-hover:translate-x-1" />
                    </div>
                  </Link>
                </Reveal>
              </li>
            );
          })}
          {djs.length < 3 && (
            <li>
              <Reveal delay={djs.length * 0.08}>
                <div className="grid h-full min-h-[18rem] place-items-center rounded-[2rem] border-2 border-dashed border-cream/30 p-8 text-center">
                  <div>
                    <Icon icon={HeadphonesIcon} size={40} className="mx-auto text-gold" />
                    <p className="display mt-4 text-3xl">More DJs dropping soon</p>
                    <p className="mt-2 text-cream/70">
                      Follow{' '}
                      <a href={festival.instagram.url} target="_blank" rel="noopener noreferrer" className="font-bold underline underline-offset-4">
                        {festival.instagram.handle}
                      </a>{' '}
                      for the announcements.
                    </p>
                  </div>
                </div>
              </Reveal>
            </li>
          )}
        </ul>
      </div>
    </section>
  );
}
