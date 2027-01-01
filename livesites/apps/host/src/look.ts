// An editor's look at its own published site (docs/specs/040-publishing/site-dashboard.md "What is counted"): the address
// carries a mark, and the host carries it on to every link within the page, so the pages pressed on to count nothing
// either. Nothing about a person is kept or set: the mark is in the address alone.

import { LOOK_PARAM } from '@livesites/api-schema/site-visits';

type Link = {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): unknown;
};

/** A root path with the mark on it, its query and anchor kept. */
export function markPath(path: string, day: string): string {
  const url = new URL(path, 'https://look.invalid');
  url.searchParams.set(LOOK_PARAM, day);
  return `${url.pathname}${url.search}${url.hash}`;
}

/** A marked page's answer: its links within the site marked too, and never kept by a cache. */
export function markLook(response: Response, day: string): Response {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  headers.delete('ETag');
  headers.delete('Content-Length');
  const out = new Response(response.body, { status: response.status, headers });
  if (!response.body) return out;
  const mark = {
    element(el: Link) {
      const href = el.getAttribute('href');
      if (href?.startsWith('/') && !href.startsWith('//'))
        el.setAttribute('href', markPath(href, day));
    },
  };
  return new HTMLRewriter().on('a', mark).on('area', mark).transform(out);
}
