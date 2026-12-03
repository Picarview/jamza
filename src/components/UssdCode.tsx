'use client';

import { useState } from 'react';
import { CallIcon, CheckmarkCircle02Icon, Copy01Icon, SmartPhone01Icon } from '@hugeicons/core-free-icons';
import { festival } from '@/content/festival';
import { Icon } from './Icon';

/** tel: link that opens the dialler with the code filled in ("#" must be encoded). */
const dialHref = (code: string) => `tel:${code.replace(/#/g, '%23')}`;

function useCopy(value: string) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Older browsers: fall back to a hidden textarea.
      const t = document.createElement('textarea');
      t.value = value;
      t.setAttribute('readonly', '');
      t.style.position = 'fixed';
      t.style.opacity = '0';
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };
  return { copied, copy };
}

/**
 * "Buy with USSD" — the shortcode, a Dial button (opens the phone's dialler) and Copy.
 * `pill` is the compact hero version; `card` is the big one for the ticket sections.
 */
export function UssdCode({ variant = 'card', tone = 'dark' }: { variant?: 'pill' | 'card'; tone?: 'dark' | 'light' }) {
  const code = festival.ussd ?? '';
  const { copied, copy } = useCopy(code);
  if (!code) return null;

  if (variant === 'pill') {
    return (
      <div className="glass flex w-fit max-w-full flex-wrap items-center gap-x-3 gap-y-2 rounded-[1.75rem] py-2 pl-4 pr-2 sm:rounded-full">
        <span className="flex items-center gap-2 text-sm font-semibold text-cream/80">
          <Icon icon={SmartPhone01Icon} size={16} className="text-gold" /> Buy by USSD
        </span>
        <span className="font-mono text-lg font-black tracking-[0.08em] text-cream sm:text-xl">{code}</span>
        <span className="flex gap-1.5">
          <a href={dialHref(code)} className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1.5 text-sm font-bold text-plum">
            <Icon icon={CallIcon} size={14} /> Dial
          </a>
          <button
            type="button"
            onClick={copy}
            aria-label={`Copy USSD code ${code}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-cream/30 px-3 py-1.5 text-sm font-bold text-cream transition-colors hover:bg-cream/10"
          >
            <Icon icon={copied ? CheckmarkCircle02Icon : Copy01Icon} size={14} /> {copied ? 'Copied' : 'Copy'}
          </button>
        </span>
        <span className="sr-only" role="status" aria-live="polite">
          {copied ? 'USSD code copied' : ''}
        </span>
      </div>
    );
  }

  const light = tone === 'light';
  return (
    <div
      className={`flex flex-col gap-5 rounded-[2rem] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8 ${
        light ? 'bg-cream text-plum shadow-[10px_14px_0_rgb(0_0_0/0.3)]' : 'bg-black text-cream shadow-[8px_10px_0_rgb(0_0_0/0.45)]'
      }`}
    >
      <div className="flex items-center gap-4">
        <span className={`grid size-14 shrink-0 place-items-center rounded-full ${light ? 'bg-plum text-cream' : 'bg-lime text-black'}`}>
          <Icon icon={SmartPhone01Icon} size={26} />
        </span>
        <div>
          <p className={`text-sm font-bold uppercase tracking-[0.14em] ${light ? 'text-plum/60' : 'text-lime'}`}>Buy tickets on any phone</p>
          <p className="mt-1 font-mono text-[clamp(1.9rem,7vw,3rem)] font-black leading-none tracking-[0.06em]">{code}</p>
          <p className={`mt-2 text-sm ${light ? 'text-plum/65' : 'text-cream/70'}`}>Dial the code and follow the prompts. No data needed.</p>
        </div>
      </div>
      <div className="flex gap-2 sm:shrink-0">
        <a
          href={dialHref(code)}
          className={`btn flex-1 justify-center sm:flex-none ${light ? 'bg-plum text-cream shadow-[4px_5px_0_var(--color-tomato)]' : 'bg-lime text-black shadow-[4px_5px_0_#000]'}`}
        >
          <Icon icon={CallIcon} size={18} /> Dial
        </a>
        <button
          type="button"
          onClick={copy}
          aria-label={`Copy USSD code ${code}`}
          className={`btn flex-1 justify-center sm:flex-none ${light ? 'border-2 border-plum/20 text-plum hover:border-plum/50' : 'border-2 border-cream/25 text-cream hover:border-cream/60'}`}
        >
          <Icon icon={copied ? CheckmarkCircle02Icon : Copy01Icon} size={18} /> {copied ? 'Copied!' : 'Copy code'}
        </button>
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? 'USSD code copied' : ''}
      </span>
    </div>
  );
}
