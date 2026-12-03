'use client';

import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import { Fragment, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight01Icon, SnowflakeIcon } from '@hugeicons/core-free-icons';
import type { LineupArtist } from '@/content/lineup';
import { safeUrl } from '@/lib/safe-url';
import { brand } from '../Brand';
import { Icon } from '../Icon';
import { Reveal } from '../Reveal';

const sizes = {
  main: { text: 'text-[clamp(2.4rem,6.5vw,5.25rem)]', flake: 28 },
  guest: { text: 'text-[clamp(1.6rem,3.6vw,2.75rem)]', flake: 18 },
} as const;

/** Local photos (/images/…) or CMS uploads (https). */
const photoOf = (a: LineupArtist) => (a.image.startsWith('/') ? a.image : safeUrl(a.image));

/**
 * Festival-poster billing: names in a row with snowflakes between them. Each name opens the
 * person's page. On pointer devices the photo follows the cursor; on touch it sits above the name.
 */
export function NameBilling({
  people,
  size = 'main',
  showRole = false,
  flake = 'text-tomato',
}: {
  people: LineupArtist[];
  size?: keyof typeof sizes;
  showRole?: boolean;
  flake?: string;
}) {
  const [hovered, setHovered] = useState<LineupArtist | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 300, damping: 28 });
  const sy = useSpring(y, { stiffness: 300, damping: 28 });

  return (
    <div
      onPointerMove={(e) => {
        x.set(e.clientX);
        y.set(e.clientY);
      }}
    >
      <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-3 sm:gap-x-5">
        {people.map((person, i) => {
          const photo = photoOf(person);
          return (
            <Fragment key={person.id}>
              {i > 0 && (
                <li aria-hidden className={flake}>
                  <Icon icon={SnowflakeIcon} size={sizes[size].flake} />
                </li>
              )}
              <li onPointerEnter={() => setHovered(person)} onPointerLeave={() => setHovered(null)} className="group text-center">
                <Reveal delay={Math.min(i, 8) * 0.04}>
                  <Link href={`/${person.slug}`} aria-label={`${person.name} — ${person.role}`}>
                    {photo && (
                      <img
                        src={photo}
                        alt=""
                        loading="lazy"
                        className="mx-auto mb-2 size-14 rounded-full border-4 border-peach object-cover [@media(hover:hover)]:hidden"
                      />
                    )}
                    <span className={`headline block uppercase transition-colors duration-300 group-hover:text-ember ${sizes[size].text}`}>
                      {brand(person.name)}
                    </span>
                    <span className="mt-1 flex items-center justify-center gap-1 text-sm font-semibold text-lavender/70">
                      {showRole && person.role && person.role !== 'Special guest' ? brand(person.role) : null}
                      <Icon
                        icon={ArrowUpRight01Icon}
                        size={13}
                        className="opacity-50 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:opacity-100"
                      />
                    </span>
                  </Link>
                </Reveal>
              </li>
            </Fragment>
          );
        })}
      </ul>

      {/* Cursor-following portrait preview (pointer devices). */}
      <AnimatePresence>
        {hovered && photoOf(hovered) && (
          <motion.div
            key={hovered.id}
            aria-hidden
            className="pointer-events-none fixed left-0 top-0 z-40 hidden w-56 overflow-hidden rounded-[1.75rem] border-[6px] border-peach shadow-[10px_14px_0_rgb(0_0_0/0.35)] [@media(hover:hover)]:block"
            style={{ x: sx, y: sy, translateX: '-50%', translateY: '-110%' }}
            initial={{ opacity: 0, scale: 0.6, rotate: -12 }}
            animate={{ opacity: 1, scale: 1, rotate: -4 }}
            exit={{ opacity: 0, scale: 0.6, rotate: 8 }}
            transition={{ type: 'spring', stiffness: 400, damping: 26 }}
          >
            <img src={photoOf(hovered)} alt="" className="aspect-[4/5] w-full object-cover" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
