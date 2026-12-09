import { TourPoster } from '@liveworkspace/marketing-site/components/tour/TourPoster';
import { TourTrigger } from '@liveworkspace/marketing-site/components/tour/TourTrigger';
import { TOURS, tourLength } from '@liveworkspace/marketing-site/lib/tours';
import type { CSSProperties } from 'react';

// The platform's tour in the front door's hero (liveworkspace/docs/specs/010-site/site.md "The front door",
// docs/specs/006-media/tours.md): a card in the hub's top-right corner in the app cards' look, the poster over "Watch
// the tour" and its length; on a phone, where the hub is left out, the same card runs the full width above the app
// grid. Pressing it plays the tour in the shared player.

const LENGTH = tourLength(TOURS.liveworkspace.seconds);

function Words() {
  return (
    <span className="flex items-baseline justify-between gap-3 px-1 pt-2 pb-0.5">
      <span className="text-sm font-semibold text-slate-900 dark:text-white">Watch the tour</span>
      <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">{LENGTH}</span>
    </span>
  );
}

/** In the hub, at the grid's (528, 52): the top-right corner, clear of livediagram's card and liveplanner's. */
export function HubTourCard() {
  return (
    <TourTrigger
      site="liveworkspace"
      style={
        {
          left: `${(528 / 600) * 100}%`,
          top: `${(52 / 500) * 100}%`,
          animationDelay: '-4.5s',
        } as CSSProperties
      }
      className="lw-float absolute w-[23%] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/70 bg-white/95 p-1.5 shadow-xl shadow-slate-900/10 transition-[scale,box-shadow] duration-micro ease-out hover:scale-[1.04] hover:shadow-2xl hover:ring-2 hover:ring-slate-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-500 motion-reduce:hover:scale-100 dark:border-slate-700/80 dark:bg-slate-900/95 dark:shadow-black/40"
    >
      <TourPoster site="liveworkspace" className="rounded-xl" discClassName="size-8" />
      <span className="block px-1 pt-1.5 pb-0.5 text-sm font-semibold whitespace-nowrap text-slate-900 dark:text-white">
        Watch the tour
      </span>
    </TourTrigger>
  );
}

/** On a phone, above the app grid. */
export function PhoneTourCard() {
  return (
    <TourTrigger
      site="liveworkspace"
      className="mt-6 block w-full rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm sm:hidden dark:border-slate-700 dark:bg-slate-900"
    >
      <TourPoster site="liveworkspace" className="rounded-xl" showLength={false} />
      <Words />
    </TourTrigger>
  );
}
