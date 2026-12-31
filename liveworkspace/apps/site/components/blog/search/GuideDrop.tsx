// The guides found from a guide's page, under its field (GuideSearch.tsx): the first five, the matched words marked, then
// all of them on the front page. Part of the search's own chunk (engine.ts).

import { blogSearchUrl, type BlogSearchEntry } from '@liveworkspace/help-registry/blog';
import { queryWords } from '@liveworkspace/help-registry/search';
import { Marked } from '@/components/Marked';
import { DROP_LINE, shownQuery } from './shown-query';

const SHOWN = 5;

const ROW =
  'block px-4 py-3 transition-colors hover:bg-slate-50 focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-slate-600 dark:hover:bg-slate-800';
const FOOT =
  'block border-t border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-slate-600 dark:border-slate-800 dark:text-white dark:hover:bg-slate-800';

export function GuideDrop({ query, found }: { query: string; found: readonly BlogSearchEntry[] }) {
  if (found.length === 0)
    return (
      <>
        <p className={DROP_LINE}>No guides match “{shownQuery(query)}”.</p>
        <a href="/blog" className={FOOT}>
          See All Guides
        </a>
      </>
    );
  const words = queryWords(query);
  return (
    <>
      <ul>
        {found.slice(0, SHOWN).map((guide) => (
          <li key={guide.slug}>
            <a href={`/blog/${guide.slug}`} data-guide-result="" className={ROW}>
              <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                <Marked text={guide.title} words={words} />
              </span>
              <span className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                <Marked text={guide.description} words={words} />
              </span>
            </a>
          </li>
        ))}
      </ul>
      {found.length > SHOWN ? (
        <a href={blogSearchUrl('', query)} className={FOOT}>
          See All {found.length} Guides
        </a>
      ) : null}
    </>
  );
}
