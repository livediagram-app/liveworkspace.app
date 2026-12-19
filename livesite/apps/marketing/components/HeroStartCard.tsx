import { ctaHref } from '@livesite/api-schema';
import { templateCreateHref } from '@livesite/templates';
import type { CSSProperties } from 'react';
import { createLabelPrefix } from '@/lib/create-label';
import { BOARD_CARD, boardX, boardY } from './hero-board-card';

// The blank site's card in the hero's fan (docs/specs/019-marketing/marketing-site.md "Hero"): a card among the
// template cards, held still in the middle, that opens a new site on its first page at the three sizes it is laid out
// at. The slot was the tour's, until livesite has one.
const BLANK_SITE = 'blank-wireframe-browser';
const TITLE = 'Blank Site';

// A page drawn at Desktop, Tablet and Phone side by side, the way the editor's canvas shows every route.
function Breakpoints({ className = '' }: { className?: string }) {
  const frame = 'flex flex-col gap-[3px] rounded-[3px] bg-white p-[3px] ring-1 ring-cyan-200';
  const bar = 'h-[3px] rounded-full bg-cyan-500';
  const line = 'h-[2px] rounded-full bg-slate-200';
  return (
    <span aria-hidden className={`flex items-end justify-center gap-1.5 ${className}`}>
      <span className={`${frame} h-[62%] w-[46%]`}>
        <span className={`${bar} w-1/3`} />
        <span className="flex-1 rounded-[2px] bg-cyan-100" />
        <span className="grid grid-cols-3 gap-[3px]">
          <span className={line} />
          <span className={line} />
          <span className={line} />
        </span>
      </span>
      <span className={`${frame} h-[52%] w-[28%]`}>
        <span className={`${bar} w-1/2`} />
        <span className="flex-1 rounded-[2px] bg-cyan-100" />
        <span className="grid grid-cols-2 gap-[3px]">
          <span className={line} />
          <span className={line} />
        </span>
      </span>
      <span className={`${frame} h-[44%] w-[15%]`}>
        <span className={`${bar} w-2/3`} />
        <span className="flex-1 rounded-[2px] bg-cyan-100" />
        <span className={line} />
      </span>
    </span>
  );
}

export function HeroStartCard() {
  return (
    <a
      href={ctaHref(templateCreateHref(BLANK_SITE), 'Home.HeroBlank')}
      className="flex h-56 w-[6.5rem] flex-col gap-2 rounded-xl border border-cyan-200 bg-white p-2 text-slate-900 shadow-[0_30px_60px_-30px_var(--hero-card-shadow)] outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-cyan-400 sm:h-72 sm:w-56 sm:gap-3 sm:rounded-2xl sm:p-4 dark:border-transparent"
    >
      <span className="truncate text-xs font-semibold sm:text-sm">
        <span className="sr-only">{createLabelPrefix(TITLE)}</span>
        {TITLE}
      </span>
      <span className="block h-20 overflow-hidden rounded-lg bg-slate-50 p-2 sm:h-32 sm:rounded-xl sm:p-3">
        <Breakpoints className="h-full" />
      </span>
    </a>
  );
}

// The same card pinned to the moodboard from `xl` (HeroBoard): a white card, the drawing over its title.
export function HeroStartBoardCard() {
  return (
    <a
      href={ctaHref(templateCreateHref(BLANK_SITE), 'Home.HeroBlank')}
      className={BOARD_CARD}
      // Top right of the board, where a template card was (HeroBoard's SLOTS).
      style={
        {
          left: boardX(25, 1.5),
          top: boardY(2.5, 0.1),
          width: '12.5rem',
          '--tilt': '0deg',
        } as CSSProperties
      }
    >
      <span className="block aspect-[8/5] overflow-hidden rounded-[0.5625rem] bg-slate-50 p-3">
        <Breakpoints className="h-full" />
      </span>
      <span className="truncate px-1 pb-0.5 text-[0.8125rem] font-semibold">
        <span className="sr-only">{createLabelPrefix(TITLE)}</span>
        {TITLE}
      </span>
    </a>
  );
}
