'use client';

// A search's guides on the blog's list pages (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"): the
// page's own cards without their pictures, the matched words marked, and a guide found only by its words naming them.
// Part of the search's own chunk (engine.ts).

import type { BlogSearchEntry } from '@liveworkspace/help-registry/blog';
import { queryWords, wordsFound } from '@liveworkspace/help-registry/search';
import { Marked } from '@/components/Marked';
import { longDate } from '@/lib/blog/dates';
import { AppNames, CARD, TITLE_HOVER } from '../GuideCardParts';
import { guides, SEARCH_BUTTON } from './search-states';
import { shownQuery } from './shown-query';

export function GuideResults({
  query,
  found,
  onClear,
}: {
  query: string;
  found: readonly BlogSearchEntry[];
  onClear: () => void;
}) {
  const shown = shownQuery(query);
  const words = queryWords(query);
  if (found.length === 0)
    return (
      <section aria-label="Search results" className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
          <h2 className="max-w-full text-[1.7rem] leading-[1.15] font-semibold tracking-[-0.02em] text-balance wrap-anywhere text-slate-900 dark:text-white">
            No guides match “{shown}”.
          </h2>
          <p className="max-w-[460px] text-base leading-relaxed text-slate-600 dark:text-slate-300">
            Try fewer words, or the name of an app or a topic.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={onClear} className={SEARCH_BUTTON}>
              Clear Search
            </button>
            <a href="/blog" className={SEARCH_BUTTON}>
              See All Guides
            </a>
          </div>
        </div>
      </section>
    );
  return (
    <section aria-label="Search results" className="mx-auto max-w-7xl px-4 sm:px-6">
      <div className="mb-7 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 className="min-w-0 text-[1.7rem] leading-[1.15] font-semibold tracking-[-0.02em] wrap-anywhere text-slate-900 sm:text-[2rem] dark:text-white">
          Guides for “{shown}”
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">{guides(found.length)}</p>
      </div>
      <ul className="grid gap-5 sm:grid-cols-2 lg:gap-8">
        {found.map((guide) => (
          <li key={guide.slug} className="flex">
            <a
              href={`/blog/${guide.slug}`}
              data-guide-result=""
              className={`${CARD} flex w-full flex-col gap-3 p-6 sm:p-7`}
            >
              <AppNames apps={guide.apps} />
              <h3
                className={`text-[1.3rem] leading-[1.25] font-semibold tracking-[-0.015em] text-balance text-slate-900 sm:text-[1.45rem] dark:text-white ${TITLE_HOVER}`}
              >
                <Marked text={guide.title} words={words} />
              </h3>
              <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
                <Marked text={guide.description} words={words} />
              </p>
              <InTheGuide guide={guide} query={query} />
              <p className="mt-auto text-sm text-slate-500 dark:text-slate-400">
                {longDate(guide.updated)} · {guide.minutes} min read
              </p>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The words a guide was found by that its title and summary don't show. */
function InTheGuide({ guide, query }: { guide: BlogSearchEntry; query: string }) {
  const own = wordsFound(guide, query);
  if (own.length === 0) return null;
  return (
    <p className="text-sm wrap-anywhere text-slate-600 dark:text-slate-300">
      In the guide: <Marked text={own.join(', ')} words={own} />
    </p>
  );
}
