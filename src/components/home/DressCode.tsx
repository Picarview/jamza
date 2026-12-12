import Image from 'next/image';
import { GiftIcon } from '@hugeicons/core-free-icons';
import { Icon } from '@/components/Icon';
import { Reveal } from '@/components/Reveal';
import { brand } from '@/components/Brand';
import { festival } from '@/content/festival';

/** Dress code: African print in the festival colours, plus the JAMZA! × GTP dress-to-impress gifts. */
export function DressCode() {
  return (
    <section id="dress-code" aria-labelledby="dress-title" className="scroll-mt-24 overflow-hidden bg-night py-24 sm:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <div>
          <Reveal>
            <p className="eyebrow text-gold">Dress code · {brand('JAMZA!')} × GTP</p>
            <h2 id="dress-title" className="display mt-4 text-6xl leading-[0.9] sm:text-7xl">
              Come in African print
            </h2>
            <p className="mt-5 max-w-lg text-lg text-cream/80">
              Dress in African print for {brand('JAMZA!')} 2026, preferably in the festival colours: purple, cream, red or green.
            </p>
          </Reveal>

          <ul className="mt-10 flex flex-wrap gap-5 sm:gap-7">
            {festival.dressColours.map((c, i) => (
              <li key={c.name} className="text-center">
                <Reveal delay={i * 0.08} rotate={i % 2 ? 8 : -8}>
                  <span
                    className="block size-20 rounded-full border-[5px] border-peach shadow-[6px_8px_0_rgb(0_0_0/0.4)] sm:size-24"
                    style={{ background: c.hex }}
                  />
                  <span className="display mt-3 block text-2xl">{c.name}</span>
                </Reveal>
              </li>
            ))}
          </ul>

          <Reveal delay={0.15}>
            <div className="mt-10 flex items-start gap-4 rounded-[1.75rem] border-2 border-dashed border-gold/50 p-5 sm:p-6">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gold text-plum">
                <Icon icon={GiftIcon} size={24} />
              </span>
              <div>
                <p className="display text-3xl">Dress to impress!</p>
                <p className="mt-1 text-cream/80">
                  Three attendees rocking <b className="text-gold">full GTP</b> or <b className="text-gold">a touch of GTP</b> will take home special gifts from
                  GTP.
                </p>
              </div>
            </div>
          </Reveal>
        </div>

        <Reveal delay={0.1} rotate={-4}>
          <div className="mx-auto max-w-md -rotate-2 overflow-hidden rounded-[2rem] border-[7px] border-peach shadow-[14px_18px_0_rgb(0_0_0/0.35)]">
            <Image
              src="/images/festival/dress-code-gtp.webp"
              alt="JAMZA! × GTP dress code: come dressed in African print, preferably in purple, cream, red or green. Three attendees rocking full or a touch of GTP win special gifts from GTP."
              width={1080}
              height={1350}
              sizes="(min-width: 1024px) 28rem, 92vw"
              className="h-auto w-full"
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}
