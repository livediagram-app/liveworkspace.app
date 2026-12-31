'use client';

// The search on a guide's page (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"): a small field whose
// first guides drop under it, over the page, so the guide being read stays where it is. Enter, or See All, opens the
// front page on the same search; this page's own address never changes.

import { useRef, useState } from 'react';
import { locationWithQuery } from '@liveworkspace/help-registry/query';
import { isComposingKey, useClickOutside } from '@liveworkspace/ui';
import { SearchInput } from '@liveworkspace/ui/search-input';
import { failure, focusFirstResult, SearchStatus } from './search-states';
import { DROP_LINE } from './shown-query';
import { useBlogSearch } from './use-blog-search';

export function GuideSearch({ size, className }: { size: 'row' | 'lg'; className: string }) {
  const [query, setQuery] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const search = useBlogSearch(query);
  const { active, ready, failed, retry } = search;
  const open = active && !dismissed;
  useClickOutside(box, () => setDismissed(true), open);
  const change = (next: string) => {
    setQuery(next);
    setDismissed(false);
  };
  return (
    <div
      ref={box}
      role="search"
      data-agent-skip=""
      onFocus={() => setDismissed(false)}
      // Tabbing on past the last guide closes the list; focus moving within it does not.
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setDismissed(true);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || isComposingKey(e) || !query) return;
        e.preventDefault();
        change('');
        box.current?.querySelector('input')?.focus();
      }}
      className={`relative ${size === 'lg' ? '[&_input]:h-11 [&_input]:rounded-xl [&_input]:text-base' : 'pointer-coarse:[&_input]:h-11 pointer-coarse:[&_input]:text-base'} ${className}`}
    >
      <SearchInput
        size={size}
        value={query}
        onChange={change}
        onKeyDown={(e) => {
          if (isComposingKey(e)) return;
          if (e.key === 'ArrowDown') focusFirstResult(e, box.current);
          else if (e.key === 'Enter' && query.trim())
            window.location.assign(
              locationWithQuery(new URL('/blog', window.location.href).href, query),
            );
        }}
        placeholder="Search the Blog"
        ariaLabel="Search the Blog"
        clearAriaLabel="Clear Search"
        clearDescription="Clear the blog search."
      />
      <SearchStatus {...search} active={open} query={query} />
      {open ? (
        <div
          role="region"
          aria-label="Search results"
          className="absolute top-full right-0 left-0 z-30 mt-2 max-h-[60vh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl lg:left-auto lg:w-96 dark:border-slate-700 dark:bg-slate-900"
        >
          {failed ? (
            <p className={DROP_LINE}>
              {failure()}{' '}
              <button
                type="button"
                onClick={retry}
                className="relative touch-target cursor-pointer font-semibold text-slate-900 underline underline-offset-4 dark:text-white"
              >
                Try Again
              </button>
            </p>
          ) : !ready ? (
            <p className={DROP_LINE}>Searching…</p>
          ) : (
            <ready.GuideDrop query={query} found={ready.found} />
          )}
        </div>
      ) : null}
    </div>
  );
}
