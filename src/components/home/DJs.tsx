import { Clock01Icon, HeadphonesIcon } from '@hugeicons/core-free-icons';
import { festival } from '@/content/festival';
import type { LineupArtist } from '@/content/lineup';
import { Icon } from '../Icon';
import { Reveal } from '../Reveal';
import { NameBilling } from './NameBilling';

/** The After Party DJs, billed like the lineup: names only; each opens the DJ's page. */
export function DJs({ djs }: { djs: LineupArtist[] }) {
  const afterParty = festival.acts.find((a) => a.id === 'after-party');
  return (
    <section id="djs" aria-labelledby="djs-title" className="relative overflow-hidden bg-[linear-gradient(160deg,#7a1aa3_0%,#430a5e_55%,#12031c_100%)] py-28">
      <div className="absolute -right-24 top-10 size-[28rem] rounded-full bg-ember/25 blur-[130px]" />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal className="text-center">
          <p className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold">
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
          <p className="mx-auto mt-4 max-w-xl text-lg text-cream/80">Women and nonbinary DJs from Accra’s scene, keeping the floor moving into the early hours.</p>
        </Reveal>

        {djs.length > 0 ? (
          <div className="mt-14">
            <NameBilling people={djs} flake="text-gold" />
          </div>
        ) : null}
        <Reveal delay={0.1}>
          <p className="mt-12 text-center text-cream/70">
            {djs.length ? 'More DJs dropping soon. ' : 'The DJ lineup drops soon. '}Follow{' '}
            <a href={festival.instagram.url} target="_blank" rel="noopener noreferrer" className="font-bold text-cream underline underline-offset-4">
              {festival.instagram.handle}
            </a>{' '}
            for the announcements.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
