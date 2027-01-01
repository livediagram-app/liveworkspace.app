// Whether a page served is a view, and whether that view is a visit (docs/specs/040-publishing/site-dashboard.md "What is
// counted"), from that one request and nothing else: no cookie, no address, nothing remembered from one to the next. Pure.

import { lookMarkOf, PAGE_MAX, referrerName } from '@livesites/api-schema/site-visits';
import { isBot } from './bots';
import { appOrigin } from './check';
import type { Env } from './env';
import { hostnameOf, type Address } from './hostname';

export type Visit = {
  /** The page's path on the site, never its query. */
  page: string;
  /** Arrived from outside the site. */
  visit: boolean;
  /** The referring website's name, for a visit that named one. */
  from: string | null;
};

const PREFETCH = /\b(prefetch|prerender|preview)\b/i;

function urlOf(value: string | null): URL | null {
  if (!value) return null;
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

/** Whether a person opened a page: a whole page in a tab, by a browser, not fetched ahead of time. */
function openedByAPerson(headers: Headers): boolean {
  const dest = headers.get('sec-fetch-dest');
  if (dest && dest !== 'document') return false;
  for (const name of ['sec-purpose', 'purpose', 'x-purpose', 'x-moz'])
    if (PREFETCH.test(headers.get(name) ?? '')) return false;
  return !isBot(headers.get('user-agent'));
}

/** The view a served page is, or null for one that is not counted. `request` is as the visitor sent it. */
export function visitOf(
  request: Request,
  answer: Pick<Response, 'status' | 'headers'>,
  address: Address,
  env: Pick<Env, 'APP_HOST' | 'APP_ORIGIN' | 'LOCAL_HOSTS'>,
): Visit | null {
  if (request.method !== 'GET') return null;
  if (answer.status !== 200 && answer.status !== 304) return null;
  if (!(answer.headers.get('content-type') ?? '').startsWith('text/html')) return null;
  const { headers } = request;
  if (!openedByAPerson(headers)) return null;
  // The editor's own look, and every page pressed on to from it.
  if (lookMarkOf(new URL(request.url))) return null;

  const path = new URL(request.url).pathname;
  const free = address.kind === 'free';
  const page = ((free ? path.slice(address.prefix.length) : path) || '/').slice(0, PAGE_MAX);
  const view = (visit: boolean, from: string | null = null): Visit => ({ page, visit, from });

  const appHost = urlOf(appOrigin(env))?.hostname ?? '';
  const sent = headers.get('referer');
  const referer = urlOf(sent);
  const site = headers.get('sec-fetch-site');
  if (referer) {
    const host = referer.hostname.toLowerCase();
    if (host === appHost) {
      // A free address is a path on the app's own host: under it is this site, anything else the app (Open Site, the
      // person check's way back), whose looks are not visits to count.
      const here =
        free &&
        (referer.pathname === address.prefix || referer.pathname.startsWith(`${address.prefix}/`));
      return here ? view(false) : null;
    }
    if (!free && host === hostnameOf(request)) return view(false);
    return view(true, referrerName(sent!));
  }
  if (free) {
    // From the app's own origin, with nothing named.
    if (site === 'same-origin') return null;
    // A free address's own pages are sandboxed, so a press on one of their links names nothing and reads as another
    // site's: never a visit, or every page would be one. A browser too old to say is taken at its word.
    if (site && site !== 'none') return view(false);
  } else if (site === 'same-origin') return view(false);
  return view(true);
}
