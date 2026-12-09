import { TourPoster } from '@liveworkspace/marketing-site/components/tour/TourPoster';
import { TourTrigger } from '@liveworkspace/marketing-site/components/tour/TourTrigger';

// The tour's card in the hero's fan (docs/specs/019-marketing/marketing-site.md "Hero", liveworkspace/docs/specs/
// 006-media/tours.md): a snapshot taped up level like its neighbours, the tour's poster where a template's preview
// would be and "Watch the tour" as its caption. Pressing it plays the tour in the shared player.
export function HeroTourCard() {
  return (
    <TourTrigger
      site="livediagram"
      className={`relative flex h-56 w-[6.5rem] flex-col gap-2 rounded-md border border-sky-200 bg-white p-2 text-slate-900 shadow-[0_30px_60px_-30px_var(--hero-card-shadow)] outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 sm:h-72 sm:w-56 sm:gap-3 sm:rounded-lg sm:p-3 dark:border-transparent`}
    >
      <span
        aria-hidden
        className="hero-wb-tape pointer-events-none absolute -top-2.5 left-1/2 h-4 w-12 -translate-x-1/2 sm:-top-3 sm:h-5 sm:w-20"
        style={{ rotate: '-3deg' }}
      />
      <span className="order-last truncate text-xs font-semibold sm:text-sm">
        <span className="sm:hidden">The tour</span>
        <span className="max-sm:hidden">Watch the tour</span>
      </span>
      <span className="block h-20 overflow-hidden rounded-lg sm:h-32 sm:rounded-xl">
        <TourPoster
          site="livediagram"
          fill
          discClassName="size-8 text-[14px] sm:size-12 sm:text-[20px]"
        />
      </span>
    </TourTrigger>
  );
}
