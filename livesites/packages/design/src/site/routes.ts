// Routes (docs/specs/030-site/site-model.md "Pages and routes"): a page's path, checked with a reason per refusal,
// suggested from a title, and the home page moved between pages.
import { SITE_LIMITS, type SitePage } from './types';

export const HOME_ROUTE = '/';
/** A collection route's last segment (`/journal/[slug]`): one page per connected item. */
export const COLLECTION_SEGMENT = '[slug]';

const SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED = new Set(['api', 'sitemap.xml', 'robots.txt', 'favicon.ico', '404']);
const MAX_SEGMENTS = 3;

export type RouteProblem =
  | 'empty'
  | 'no-slash'
  | 'trailing-slash'
  | 'too-long'
  | 'too-deep'
  | 'bad-segment'
  | 'reserved'
  | 'taken'
  | 'home-taken'
  | 'collection-not-last';

/** What each refusal says, for the route field. */
export const ROUTE_PROBLEM_TEXT: Readonly<Record<RouteProblem, string>> = {
  empty: 'A page needs a route.',
  'no-slash': 'A route starts with a slash, like /menu.',
  'trailing-slash': 'A route does not end with a slash.',
  'too-long': `A route is at most ${SITE_LIMITS.routeLength} characters.`,
  'too-deep': `A route has at most ${MAX_SEGMENTS} parts.`,
  'bad-segment': 'Use lower case letters, numbers and single hyphens between slashes.',
  reserved: 'That route is kept for the published site itself.',
  taken: 'Another page already has that route.',
  'home-taken': 'Another page is the home page. Make this one the home page instead.',
  'collection-not-last': '[slug] may only end a route.',
};

/** The route's segments (`/journal/[slug]` -> ['journal', '[slug]']); `/` has none. */
export function routeSegments(route: string): string[] {
  return route === HOME_ROUTE ? [] : route.slice(1).split('/');
}

export function isCollectionRoute(route: string): boolean {
  return route.endsWith(`/${COLLECTION_SEGMENT}`);
}

/** The key two routes clash on: a collection route's parameter is one slot whatever it is named. */
function routeKey(route: string): string {
  return route.toLowerCase();
}

/** Why `route` cannot be `pageId`'s among `pages`, or null when it may. */
export function checkRoute(
  route: string,
  pages: readonly Pick<SitePage, 'id' | 'route'>[],
  pageId?: string,
): RouteProblem | null {
  if (route === '') return 'empty';
  if (!route.startsWith('/')) return 'no-slash';
  if (route.length > SITE_LIMITS.routeLength) return 'too-long';
  if (route !== HOME_ROUTE) {
    if (route.endsWith('/')) return 'trailing-slash';
    const segments = routeSegments(route);
    if (segments.length > MAX_SEGMENTS) return 'too-deep';
    if (segments[0]!.startsWith('_') || RESERVED.has(segments[0]!)) return 'reserved';
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i]!;
      if (s === COLLECTION_SEGMENT) {
        if (i !== segments.length - 1 || i === 0) return 'collection-not-last';
        continue;
      }
      if (!SEGMENT.test(s)) return 'bad-segment';
    }
  }
  const key = routeKey(route);
  const clash = pages.find((p) => p.id !== pageId && routeKey(p.route) === key);
  if (clash) return route === HOME_ROUTE ? 'home-taken' : 'taken';
  return null;
}

/** `text` as a route segment: lower case, accents dropped, words joined with single hyphens. */
export function slugify(text: string): string {
  const slug = text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-');
  return trimEnd(trimEdges(slug, '-').slice(0, 40), '-');
}

/** `text` without `ch` at its start. A scan, not `/^-+/`: a run of the character costs one pass. */
export function trimStart(text: string, ch: string): string {
  let from = 0;
  while (text[from] === ch) from++;
  return text.slice(from);
}

/** `text` without `ch` at its end. A scan, not `/-+$/`, which retries the run from each of its characters. */
export function trimEnd(text: string, ch: string): string {
  let to = text.length;
  while (to > 0 && text[to - 1] === ch) to--;
  return text.slice(0, to);
}

/** `text` without `ch` at either end (`/a/b/` to `a/b` for a slash). */
export function trimEdges(text: string, ch: string): string {
  return trimEnd(trimStart(text, ch), ch);
}

/** A free route for a page titled `title`: `/our-story`, then `/our-story-2`, ... (`/page` for a title with no
 *  letters). `under` nests it (`/journal`). */
export function suggestRoute(
  title: string,
  pages: readonly Pick<SitePage, 'id' | 'route'>[],
  pageId?: string,
  under = '',
): string {
  const slug = slugify(title) || 'page';
  const base = `${under}/${slug}`;
  const free = (r: string) => checkRoute(r, pages, pageId) === null;
  if (free(base)) return base;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base}-${n}`;
    if (free(candidate)) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

/** The site's routes are well formed: each valid, unique, and exactly one home page. Each page's problem, by id. */
/** Whether a route has a route's shape at all (checkRoute's rules but the clash): what the renderer links to and the
 *  build writes. The editor never makes another, but a site's JSON comes from anyone with Edit, so `javascript:x`,
 *  `//host` or `/../x` is left out rather than written into a link or a file path. */
export function isRouteShape(route: string): boolean {
  return checkRoute(route, []) === null;
}

export function checkRoutes(pages: readonly SitePage[]): Map<string, RouteProblem> {
  const out = new Map<string, RouteProblem>();
  for (const p of pages) {
    const problem = checkRoute(p.route, pages, p.id);
    if (problem) out.set(p.id, problem);
  }
  return out;
}

/** The home page: the one whose route is `/` (the first page, if a stored site lost it). */
export function homePageOf<P extends Pick<SitePage, 'route'>>(pages: readonly P[]): P | undefined {
  return pages.find((p) => p.route === HOME_ROUTE) ?? pages[0];
}

/** The pages with `pageId` made the home page: it takes `/`, and the page that had `/` takes a route from its title. */
export function makeHomePage(pages: readonly SitePage[], pageId: string): SitePage[] {
  const target = pages.find((p) => p.id === pageId);
  if (!target || target.route === HOME_ROUTE) return pages as SitePage[];
  const others = pages.filter((p) => p.id !== pageId && p.route !== HOME_ROUTE);
  return pages.map((p) => {
    if (p.id === pageId) return { ...p, route: HOME_ROUTE };
    if (p.route !== HOME_ROUTE) return p;
    // The old home: a route from its title, free among the others and the target's old route (now free).
    return {
      ...p,
      route: suggestRoute(p.title, [...others, { id: pageId, route: HOME_ROUTE }], p.id),
    };
  });
}

/** `route` typed by a person, tidied toward a valid one: a leading slash, lower case, spaces to hyphens, no doubled
 *  or trailing slash. The result is then checked. */
export function tidyRoute(input: string): string {
  let r = input.trim().toLowerCase().replace(/\s+/g, '-');
  if (!r.startsWith('/')) r = `/${r}`;
  r = r.replace(/\/{2,}/g, '/');
  if (r.length > 1) r = trimEnd(r, '/');
  return r;
}
