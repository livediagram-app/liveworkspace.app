import { TourPoster } from '@liveworkspace/marketing-site/components/tour/TourPoster';
import { TourTrigger } from '@liveworkspace/marketing-site/components/tour/TourTrigger';
import { TOURS, tourLength } from '@liveworkspace/marketing-site/lib/tours';
import { GlyphDisc } from '@liveworkspace/ui';

// The platform's tour on the front door (liveworkspace/docs/specs/010-site/site.md "The front door",
// docs/specs/006-media/tours.md): a quiet link under the hero's promises, and the band it leads to, the first thing
// after the hero: the poster large, and the chapters beside it, each opening the tour at its start.

const PLAY = (
  <svg viewBox="0 0 12 12" aria-hidden className="size-3 translate-x-[8%]">
    <path d="M2.5 1.2v9.6l8-4.8-8-4.8Z" fill="currentColor" />
  </svg>
);

/** Under the promises: down to the band. */
export function TourLink() {
  return (
    <a
      href="#tour"
      className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full pr-2 text-sm font-semibold text-slate-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-200 dark:focus-visible:outline-white"
    >
      <GlyphDisc size={28} className="bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        {PLAY}
      </GlyphDisc>
      <span className="text-optical-line">See it in two minutes</span>
    </a>
  );
}

/** Right after the hero. Dark in both themes: it frames the video as a screen would. */
export function TourBand() {
  const { chapters, seconds } = TOURS.liveworkspace;
  return (
    <section
      id="tour"
      aria-labelledby="tour-title"
      className="scroll-mt-16 border-y border-slate-200 bg-slate-950 px-4 py-14 text-white sm:px-6 sm:py-20 dark:border-slate-800"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.6fr_1fr]">
        <TourTrigger
          site="liveworkspace"
          className="block overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/10 transition-shadow duration-micro ease-out hover:ring-white/30 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          <TourPoster site="liveworkspace" discClassName="size-16" />
        </TourTrigger>
        <div>
          <h2
            id="tour-title"
            className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
          >
            See liveworkspace in two minutes
          </h2>
          <p className="mt-3 text-lg text-slate-300">
            Six apps, one account, and everything they share, start to finish ({tourLength(seconds)}
            ).
          </p>
          <ul aria-label="Chapters" className="mt-6 grid grid-cols-2 gap-2">
            {chapters.map((c) => (
              <li key={c.name}>
                <TourTrigger
                  site="liveworkspace"
                  at={c.at}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg bg-white/5 px-3 py-2 text-sm transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span className="text-slate-400 tabular-nums">{tourLength(c.at)}</span>
                  {c.name}
                </TourTrigger>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
