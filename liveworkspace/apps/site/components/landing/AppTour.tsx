import { TourTranscript } from '@liveworkspace/marketing-site/components/tour/TourTranscript';
import { TourTrigger } from '@liveworkspace/marketing-site/components/tour/TourTrigger';
import { TOURS, tourLength, type TourSite } from '@liveworkspace/marketing-site/lib/tours';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { GlyphDisc } from '@liveworkspace/ui';
import { TourPreview } from './TourPreview';

// An app's tour in its section of the front door (liveworkspace/docs/specs/010-site/site.md "The front door" item 2,
// docs/specs/006-media/tours.md "On liveworkspace.app's apps"): the tour playing as a muted preview, a "Watch the
// tour" pill over it that opens the shared player with sound and chapters, and under it the tour in words and its
// VideoObject, so the page's HTML and its Markdown for agents say what each app's video shows.
//
// From lg its parts are items of the section's grid (Apps.tsx): the preview in its column, the transcript's summary
// right under it, and the open words in a row of their own under both columns, so opening them never moves the copy
// beside the preview and leaves no gap beside them (Work Tracker 1855).

export type AppTourSite = Exclude<TourSite, 'liveworkspace'>;

const PLAY = (
  <svg viewBox="0 0 12 12" aria-hidden className="size-[1em]">
    <path d="M2 1.2v9.6l8-4.8-8-4.8Z" fill="currentColor" />
  </svg>
);

/** The app's poster on this site: a copy of its own site's, byte for byte (apps-tours.test.tsx). */
export const tourPosterOf = (site: AppTourSite) => `/tour-posters/${site}.webp`;

export function AppTour({
  site,
  label,
  accent,
  mirrored = false,
}: {
  site: AppTourSite;
  /** What the tour shows, in a line: the preview's description. */
  label: string;
  /** The app's deep shade, for the pill's play disc. */
  accent: string;
  /** The section's preview is on the left, its copy on the right. */
  mirrored?: boolean;
}) {
  const tour = TOURS[site];
  const poster = tourPosterOf(site);
  const captionId = `${site}-tour-caption`;
  return (
    <div className="lg:contents">
      <figure
        className={`lg:row-start-1 lg:mb-3 lg:self-end ${mirrored ? 'lg:col-start-1' : 'lg:col-start-2'}`}
      >
        <TourPreview
          site={site}
          poster={poster}
          startAt={tour.chapters[0]!.at}
          name={`${site} tour preview`}
          describedBy={captionId}
        >
          <TourTrigger
            site={site}
            poster={poster}
            className="absolute inset-0 flex items-start rounded-2xl p-3 ring-1 ring-slate-900/10 transition-shadow duration-micro ease-out hover:ring-slate-900/25 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900 sm:p-4 dark:ring-white/10 dark:hover:ring-white/30 dark:focus-visible:outline-white"
          >
            <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white/95 py-1 pr-2.5 pl-1 text-xs sm:min-h-9 sm:gap-2 sm:pr-3.5 sm:text-sm font-semibold text-slate-900 shadow-[0_8px_22px_rgb(0_0_0/0.3)] transition-transform duration-micro ease-out group-hover:-translate-y-px motion-reduce:transition-none">
              <GlyphDisc
                className="size-6 text-[10px] text-white sm:size-7 sm:text-[12px]"
                style={{ backgroundColor: accent }}
              >
                {PLAY}
              </GlyphDisc>
              {/* The button's name says it all; a phone shows the disc and the length alone. */}
              <span className="text-optical-line hidden sm:inline">Watch the tour</span>
              <span className="text-optical-line font-medium text-slate-500 tabular-nums">
                {tourLength(tour.seconds)}
              </span>
            </span>
          </TourTrigger>
        </TourPreview>
        <figcaption id={captionId} className="sr-only">
          {label}
        </figcaption>
      </figure>
      <TourTranscript
        site={site}
        pageUrl={PLATFORM_SITE.url}
        placement={{ poster, anchor: site }}
        className="mt-3 px-1 lg:col-span-full lg:row-span-2 lg:row-start-2 lg:mt-0 lg:px-0"
        summaryClassName={`lg:w-[calc((100%-3.5rem)*6/11)] lg:px-1 ${mirrored ? '' : 'lg:ml-auto'}`}
      />
    </div>
  );
}
