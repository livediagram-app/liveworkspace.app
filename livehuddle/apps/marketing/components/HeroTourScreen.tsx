import { TourPoster } from '@liveworkspace/marketing-site/components/tour/TourPoster';
import { TourTrigger } from '@liveworkspace/marketing-site/components/tour/TourTrigger';
import { TOURS, tourLength } from '@liveworkspace/marketing-site/lib/tours';

// The tour in the hero (docs/specs/019-marketing/marketing-site.md "Hero", liveworkspace/docs/specs/006-media/
// tours.md): a shared screen, in the editor's screen-share look (a tile ringed in the accent), beside the calls to
// action and as tall as they are, so it never meets the Space's furniture at any width. Pressing it plays the tour
// in the shared player.
export function HeroTourScreen() {
  return (
    <TourTrigger
      site="livehuddle"
      className="inline-flex h-12 items-center gap-3 rounded-xl border-2 border-emerald-500 bg-(--hero-chip-bg) py-1 pr-4 pl-1 text-base font-semibold text-(--hero-chip-text) transition-colors hover:border-emerald-600 focus-visible:ring-4 focus-visible:ring-(--hero-ring-focus) focus-visible:outline-none dark:border-emerald-400"
    >
      <span className="block h-9 w-16 overflow-hidden rounded-lg">
        <TourPoster site="livehuddle" fill showLength={false} discClassName="size-5 text-[8px]" />
      </span>
      <span className="text-optical-centre">Watch the tour</span>
      <span className="text-sm font-medium text-(--hero-muted) tabular-nums">
        {tourLength(TOURS.livehuddle.seconds)}
      </span>
    </TourTrigger>
  );
}
