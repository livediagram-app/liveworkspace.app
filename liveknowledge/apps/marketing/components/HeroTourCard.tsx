import { TourPoster } from '@liveworkspace/marketing-site/components/tour/TourPoster';
import { TourTrigger } from '@liveworkspace/marketing-site/components/tour/TourTrigger';
import { TOURS, tourLength } from '@liveworkspace/marketing-site/lib/tours';

// The tour in the hero's drawing (docs/specs/019-marketing/marketing-site.md "Hero", liveworkspace/docs/specs/
// 006-media/tours.md): a third card in the drawing's own look, a dark outline with the lime shadow set off down and
// right, at the platform's lower right, clear of its cubes. It is laid over the drawing's 6:5 box in that box's own units, so it scales
// with the drawing from `sm`; on a phone, where the drawing is small, it sits just under it in the flow. Pressing it plays the tour in the shared player.
export function HeroTourCard({ placement }: { placement: 'drawing' | 'phone' }) {
  return (
    <TourTrigger
      site="liveknowledge"
      className={`${placement === 'drawing' ? 'absolute right-[2%] bottom-[2%] w-[46%] max-sm:hidden' : 'mx-auto -mt-4 w-full max-w-xs sm:hidden'} flex items-center gap-[4%] rounded-[0.875rem] border-[2.5px] border-slate-900 bg-white p-[2%] text-slate-900 shadow-[7px_7px_0_var(--color-brand-400)] transition-transform duration-micro ease-out hover:-translate-y-1 focus-visible:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-600 motion-reduce:transition-none dark:border-slate-100 dark:bg-slate-800 dark:text-slate-50`}
    >
      <span className="block w-[46%] shrink-0 overflow-hidden rounded-lg">
        <TourPoster
          site="liveknowledge"
          showLength={false}
          discClassName="size-7 text-[12px] sm:size-8 sm:text-[14px]"
        />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[0.6875rem] font-bold tracking-[0.05em] text-slate-500 uppercase dark:text-slate-400">
          New here?
        </span>
        <span className="text-sm leading-tight font-semibold sm:text-[0.9375rem]">
          Watch the tour
        </span>
        <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
          {tourLength(TOURS.liveknowledge.seconds)}
        </span>
      </span>
    </TourTrigger>
  );
}
