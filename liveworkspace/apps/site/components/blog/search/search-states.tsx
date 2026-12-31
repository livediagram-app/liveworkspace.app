'use client';

// What the blog's two search boxes share: what they say when they have no guides to show, and to a screen reader, and
// how the field hands focus to its results (liveworkspace/docs/specs/010-site/site.md "Searching the
// Blog"), on the list pages and on a guide.

import type { KeyboardEvent } from 'react';
import { shownQuery } from './shown-query';
import type { BlogSearchState } from './use-blog-search';

export const SEARCH_BUTTON =
  'relative inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-900 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:border-slate-600 dark:hover:bg-slate-800';

export const guides = (n: number) => `${n} ${n === 1 ? 'guide' : 'guides'}`;

/** Why the index did not load, in a few words. */
export const failure = () =>
  typeof navigator !== 'undefined' && navigator.onLine === false
    ? 'You’re offline.'
    : 'Search didn’t load.';

/** Puts focus on the first result, from the field above them. */
export function focusFirstResult(e: KeyboardEvent, within: ParentNode | null) {
  const first = within?.querySelector<HTMLAnchorElement>('[data-guide-result]');
  if (!first) return;
  e.preventDefault();
  first.focus();
}

/** Where the search stands, said to a screen reader: the results arrive away from the field. */
export function SearchStatus({
  active,
  ready,
  failed,
  query,
}: Pick<BlogSearchState, 'active' | 'ready' | 'failed'> & { query: string }) {
  const said = !active
    ? ''
    : failed
      ? `${failure()} Try again.`
      : !ready
        ? 'Searching…'
        : ready.found.length === 0
          ? `No guides match “${shownQuery(query)}”.`
          : `${guides(ready.found.length)} found.`;
  return (
    <p aria-live="polite" data-agent-skip="" className="sr-only">
      {said}
    </p>
  );
}

/** A line in the results' place: searching, or the index did not load, with the way to try again. */
export function SearchNote({
  title,
  failed = false,
  onRetry,
}: {
  title?: string;
  failed?: boolean;
  onRetry?: () => void;
}) {
  return (
    <div
      className={`mx-auto flex max-w-7xl flex-wrap items-center gap-x-5 gap-y-3 px-4 text-base text-slate-600 sm:px-6 dark:text-slate-300 ${failed ? 'pb-8' : 'min-h-[50vh] content-start pt-2'}`}
    >
      <p>{failed ? failure() : title}</p>
      {failed ? (
        <button type="button" onClick={onRetry} className={SEARCH_BUTTON}>
          Try Again
        </button>
      ) : null}
    </div>
  );
}
