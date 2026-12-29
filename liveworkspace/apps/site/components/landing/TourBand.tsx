import { TourPoster } from '@liveworkspace/marketing-site/components/tour/TourPoster';
import { TourTranscript } from '@liveworkspace/marketing-site/components/tour/TourTranscript';
import { TourTrigger } from '@liveworkspace/marketing-site/components/tour/TourTrigger';
import { TOURS, tourLength } from '@liveworkspace/marketing-site/lib/tours';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { GlyphDisc } from '@liveworkspace/ui';

// The platform's tour on the front door (liveworkspace/docs/specs/010-site/site.md "The front door",
// docs/specs/006-media/tours.md): a quiet link on the hero's promises row, and the band it leads to, the first thing
// after the hero: the poster large, the chapters beside it, each opening the tour at its start, and under them what
// the tour shows in words (its transcript, closed).

const PLAY = (
  <svg viewBox="0 0 12 12" aria-hidden className="size-3">
    <path d="M2 1.2v9.6l8-4.8-8-4.8Z" fill="currentColor" />
  </svg>
);

/** On the promises' row: down to the band. */
export function TourLink() {
  return (
    <a
      href="#tour"
      className="inline-flex min-h-11 items-center gap-2 rounded-full pr-2 text-sm font-semibold text-slate-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-200 dark:focus-visible:outline-white"
    >
      <GlyphDisc size={28} className="bg-slate-900 text-white dark:bg-white dark:text-slate-900">
        {PLAY}
      </GlyphDisc>
      <span className="text-optical-line">See it in five minutes</span>
    </a>
  );
}

/** Right after the hero, in the page's theme (Work Tracker 1688): a light band with the light poster in light, the
 *  dark band and poster in dark, switching live with the theme. */
export function TourBand() {
  const { chapters, seconds } = TOURS.liveworkspace;
  return (
    <section
      id="tour"
      aria-labelledby="tour-title"
      className="scroll-mt-16 border-y border-slate-200 bg-slate-50 px-4 py-14 text-slate-900 sm:px-6 sm:py-20 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1.6fr_1fr]">
        <TourTrigger
          site="liveworkspace"
          className="block overflow-hidden rounded-2xl shadow-[0_1px_2px_rgb(15_23_42/0.06),0_24px_48px_-16px_rgb(15_23_42/0.25)] ring-1 ring-slate-900/10 transition-shadow duration-micro ease-out hover:ring-slate-900/25 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900 dark:shadow-2xl dark:ring-white/10 dark:hover:ring-white/30 dark:focus-visible:outline-white"
        >
          <TourPoster
            site="liveworkspace"
            light="/tour-poster-light.webp"
            discClassName="size-16 text-[26px]"
          />
        </TourTrigger>
        <div>
          <h2
            id="tour-title"
            className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
          >
            See liveworkspace in five minutes
          </h2>
          <p className="mt-3 text-lg text-slate-600 dark:text-slate-300">
            Every app, one account, and everything they share, start to finish (
            {tourLength(seconds)}
            ).
          </p>
          <ul aria-label="Chapters" className="mt-6 grid grid-cols-2 gap-2">
            {chapters.map((c) => (
              <li key={c.name}>
                <TourTrigger
                  site="liveworkspace"
                  at={c.at}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg bg-white px-3 py-2 text-sm text-slate-800 ring-1 ring-slate-200 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-white/5 dark:text-white dark:ring-0 dark:hover:bg-white/10 dark:focus-visible:outline-white"
                >
                  <span className="text-slate-500 tabular-nums dark:text-slate-400">
                    {tourLength(c.at)}
                  </span>
                  {c.name}
                </TourTrigger>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <TourTranscript
        site="liveworkspace"
        pageUrl={PLATFORM_SITE.url}
        className="mx-auto mt-8 max-w-7xl border-t border-slate-200 pt-4 dark:border-slate-800"
      />
    </section>
  );
}
