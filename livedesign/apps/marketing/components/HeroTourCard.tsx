import { TourPoster } from '@liveworkspace/marketing-site/components/tour/TourPoster';
import { TourTrigger } from '@liveworkspace/marketing-site/components/tour/TourTrigger';
import type { CSSProperties } from 'react';
import { BOARD_CARD, boardX, boardY } from './hero-board-card';

// The tour's card in the hero's fan (docs/specs/019-marketing/marketing-site.md "Hero", liveworkspace/docs/specs/
// 006-media/tours.md): a card among the cards, "Watch the tour" as its title and the tour's poster where a template's preview
// would be. Pressing it plays the tour in the shared player.
export function HeroTourCard() {
  return (
    <TourTrigger
      site="livedesign"
      className={`flex h-56 w-[6.5rem] flex-col gap-2 rounded-xl border border-rose-200 bg-white p-2 text-slate-900 shadow-[0_30px_60px_-30px_var(--hero-card-shadow)] outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-rose-400 sm:h-72 sm:w-56 sm:gap-3 sm:rounded-2xl sm:p-4 dark:border-transparent`}
    >
      <span className="truncate text-xs font-semibold sm:text-sm">
        <span className="sm:hidden">The tour</span>
        <span className="max-sm:hidden">Watch the tour</span>
      </span>
      <span className="block h-20 overflow-hidden rounded-lg sm:h-32 sm:rounded-xl">
        <TourPoster
          site="livedesign"
          fill
          discClassName="size-8 text-[14px] sm:size-12 sm:text-[20px]"
        />
      </span>
    </TourTrigger>
  );
}

// The same tour pinned to the moodboard from `xl` (HeroBoard): a white card, the poster over its title.
export function HeroTourBoardCard() {
  return (
    <TourTrigger
      site="livedesign"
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
      <span className="block aspect-[8/5] overflow-hidden rounded-[0.5625rem]">
        <TourPoster site="livedesign" fill discClassName="size-10 text-[16px]" />
      </span>
      <span className="truncate px-1 pb-0.5 text-[0.8125rem] font-semibold">Watch the tour</span>
    </TourTrigger>
  );
}
