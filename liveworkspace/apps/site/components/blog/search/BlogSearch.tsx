'use client';

// The blog's search on its list pages (liveworkspace/docs/specs/010-site/site.md "Searching the Blog"): the field in the
// hero, and the results in the place of the page's own guides while there is a search. The words are kept in `?q=`.
// The index and the results' cards load with the first search.

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { locationWithQuery, queryFromLocation } from '@liveworkspace/help-registry/query';
import { isComposingKey } from '@liveworkspace/ui';
import { SearchInput } from '@liveworkspace/ui/search-input';
import { focusFirstResult, SearchNote, SearchStatus } from './search-states';
import { useBlogSearch, type BlogSearchState } from './use-blog-search';

type Search = BlogSearchState & { query: string; setQuery: (query: string) => void };
const SearchContext = createContext<Search | null>(null);

function useSearch(): Search {
  const search = useContext(SearchContext);
  if (!search) throw new Error('The blog’s search is used outside <BlogSearch>');
  return search;
}

export function BlogSearch({ children }: { children: ReactNode }) {
  const [query, setText] = useState('');
  // Whether this page has already added its one step to the history: a search emptied and begun again adds no other.
  const stepped = useRef(false);

  useEffect(() => {
    const read = () => {
      const q = queryFromLocation(window.location.search);
      if (!q) stepped.current = false;
      setText(q);
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);

  const setQuery = (next: string) => {
    setText(next);
    const href = locationWithQuery(window.location.href, next);
    if (href === window.location.href) return;
    const starting = !queryFromLocation(window.location.search) && !stepped.current;
    // null, not history.state: Next copies its own state across (packages/next-config history-state.test.js).
    try {
      if (starting) {
        window.history.pushState(null, '', href);
        stepped.current = true;
      } else window.history.replaceState(null, '', href);
    } catch {
      // Safari refuses more than 100 changes in 30 seconds; the search goes on and the next change catches up.
    }
  };

  const search = useBlogSearch(query);
  return (
    <SearchContext.Provider value={{ ...search, query, setQuery }}>
      {children}
    </SearchContext.Provider>
  );
}

/** The field, in the hero. */
export function BlogSearchField() {
  const { query, setQuery } = useSearch();
  return (
    <div
      role="search"
      data-agent-skip=""
      className="[&_input]:h-12 [&_input]:rounded-xl [&_input]:text-base [&_input]:shadow-sm"
    >
      <SearchInput
        size="lg"
        value={query}
        onChange={setQuery}
        onKeyDown={(e) => {
          if (isComposingKey(e)) return;
          if (e.key === 'Escape' && query) {
            e.preventDefault();
            setQuery('');
          } else if (e.key === 'ArrowDown') focusFirstResult(e, document);
        }}
        placeholder="Search the Blog"
        ariaLabel="Search the Blog"
        clearAriaLabel="Clear Search"
        clearDescription="Clear the blog search."
      />
    </div>
  );
}

/** The results while there is a search, else the page's own guides (`children`), which also stay under a search that
 *  could not load. */
export function BlogSearchResults({ children }: { children: ReactNode }) {
  const search = useSearch();
  const { active, ready, failed, query, setQuery, retry } = search;
  const clear = () => {
    setQuery('');
    document.querySelector<HTMLInputElement>('[role="search"] input')?.focus();
  };
  return (
    <>
      <SearchStatus {...search} />
      {active && failed ? <SearchNote failed onRetry={retry} /> : null}
      {active && !failed ? (
        ready ? (
          <ready.GuideResults query={query} found={ready.found} onClear={clear} />
        ) : (
          <SearchNote title="Searching…" />
        )
      ) : (
        children
      )}
    </>
  );
}
