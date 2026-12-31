// A search box's words, before there is anything to search: how short and how long they may be, and how an address
// carries them. Nothing else, so a page that only shows a search box takes no more than this.

/** The longest search an address carries (help-centre.md "A search survives the move") and a search reads. */
export const QUERY_MAX = 200;

/** Below this many characters a query is too short to search. */
export const MIN_QUERY = 2;

/** The query a page opens with: its `?q=`, capped, or '' when there is none. */
export function queryFromLocation(search: string): string {
  const q = new URLSearchParams(search).get('q');
  return q ? q.slice(0, QUERY_MAX) : '';
}

/** The page's address with `q` set to the box's text, or removed when the box is empty: kept in step so a reload
 *  or a shared link opens the same search. */
export function locationWithQuery(href: string, query: string): string {
  const url = new URL(href);
  const q = query.trim().slice(0, QUERY_MAX);
  if (q) url.searchParams.set('q', q);
  else url.searchParams.delete('q');
  return url.toString();
}
