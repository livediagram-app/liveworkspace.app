import { JsonLd } from '@liveworkspace/ui';
import {
  musicLine,
  type TourPlacement,
  transcriptFor,
  transcriptSections,
  tourVideoJsonLd,
} from '../../lib/tour-transcript';
import { TOURS, tourLength, type TourSite } from '../../lib/tours';

// What a tour shows, in words (liveworkspace/docs/specs/006-media/tours.md "Transcripts and captions"): a closed
// disclosure under the tour, so the page stays tidy, holding the tour chapter by chapter with the words each shows
// on screen (the tours have music and no voice-over), and the tour's VideoObject structured data. Rendered on the
// server, so the words are in the page's HTML and its Markdown for agents, open or closed. Its colours follow the
// theme, in the page's slate.

export function TourTranscript({
  site,
  pageUrl,
  placement,
  className = '',
  summaryClassName = '',
}: {
  site: TourSite;
  /** The page's canonical address, for the structured data. */
  pageUrl: string;
  /** Where a page shows another site's tour (its poster and its part of the page), for the structured data. */
  placement?: TourPlacement;
  className?: string;
  /** Lays the summary out apart from the words, for a page whose open words run wider than the summary's column
   *  (liveworkspace.app's apps, where they run under both the copy and the preview). */
  summaryClassName?: string;
}) {
  const tour = TOURS[site];
  const transcript = transcriptFor(site);
  const sections = transcriptSections(transcript, tour.chapters);
  return (
    <div className={className}>
      <details className="group rounded-xl text-slate-700 dark:text-slate-300">
        <summary
          className={`flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg text-sm font-semibold text-slate-800 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:text-slate-100 dark:focus-visible:outline-white [&::-webkit-details-marker]:hidden ${summaryClassName}`}
        >
          <svg
            viewBox="0 0 12 12"
            aria-hidden
            className="size-3 shrink-0 transition-transform duration-micro ease-out group-open:rotate-90 motion-reduce:transition-none"
          >
            <path
              d="M4.5 2.5 8 6l-3.5 3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="text-optical-line">
            Read the tour: what the {tourLength(tour.seconds)} video shows
          </span>
        </summary>
        <div className="mt-3 text-sm leading-relaxed">
          <p className="text-slate-600 dark:text-slate-400">
            {musicLine(transcript)} The tour has no voice-over: these are the words it shows on
            screen, chapter by chapter.
          </p>
          <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {sections.map((s) => (
              <div key={s.name}>
                <dt className="font-semibold text-slate-900 dark:text-white">
                  <span className="mr-2 font-normal text-slate-600 tabular-nums dark:text-slate-400">
                    {tourLength(s.at)}
                  </span>{' '}
                  {s.name}
                </dt>
                <dd className="mt-0.5">{s.lines.join(' ')}</dd>
              </div>
            ))}
          </dl>
        </div>
      </details>
      <JsonLd data={tourVideoJsonLd(site, pageUrl, placement)} />
    </div>
  );
}

/** A product landing page's row for it, right under the hero that holds the tour's card: a slim band across the
 *  page, the disclosure in the page's content width. */
export function TourTranscriptRow({ site, pageUrl }: { site: TourSite; pageUrl: string }) {
  return (
    <section
      id="tour"
      aria-label={`The ${site} tour in words`}
      className="scroll-mt-16 border-b border-slate-200 px-4 py-2 sm:px-6 dark:border-slate-800"
    >
      <TourTranscript site={site} pageUrl={pageUrl} className="mx-auto max-w-6xl" />
    </section>
  );
}
