// The site map (docs/specs/004-interface-design/site-editor.md "Pages sidebar"): a site's pages as a tree by route,
// Home first, a page nested under the page whose route is its nearest parent path (`/services/repairs` under
// `/services`), siblings in the site's page order (the navigation's). And the moves the sidebar makes on it: into a
// page and out of one, each carrying the page's children so the map stays true.
import { HOME_ROUTE, checkRoute, isCollectionRoute, routeSegments, slugify } from './routes';
import type { Site, SitePage } from './types';

export type SiteMapRow = {
  page: SitePage;
  /** 0 for Home and the top level, 1 for a child, 2 for a grandchild. */
  depth: number;
  /** The page this one is nested under, or null at the top level. */
  parentId: string | null;
  /** How many pages are nested directly under this one. */
  children: number;
  /** Its place in the header's navigation, from 1, or null when it is not in it. */
  navIndex: number | null;
};

/** The routes that are a route's parents, nearest first (`/a/b/c` -> `/a/b`, `/a`). Home is no page's parent. */
function parentRoutes(route: string): string[] {
  const segments = routeSegments(route);
  const out: string[] = [];
  for (let n = segments.length - 1; n >= 1; n--) out.push(`/${segments.slice(0, n).join('/')}`);
  return out;
}

/** Each page's parent page id (null at the top level), by its nearest parent route among the site's pages. */
export function pageParents(pages: readonly SitePage[]): Map<string, string | null> {
  const byRoute = new Map(pages.map((p) => [p.route.toLowerCase(), p.id]));
  const out = new Map<string, string | null>();
  for (const p of pages) {
    let parent: string | null = null;
    if (p.route !== HOME_ROUTE) {
      for (const r of parentRoutes(p.route)) {
        const id = byRoute.get(r.toLowerCase());
        if (id && id !== p.id) {
          parent = id;
          break;
        }
      }
    }
    out.set(p.id, parent);
  }
  return out;
}

/** Each page in the navigation's place, from 1 (the header lists the site's pages in order, render-html.ts navHtml). */
export function navPlaces(pages: readonly SitePage[]): Map<string, number> {
  const out = new Map<string, number>();
  let n = 0;
  for (const p of pages) if (p.nav !== false && !isCollectionRoute(p.route)) out.set(p.id, ++n);
  return out;
}

/** The site map, flattened in the order it is drawn: Home first, then each top-level page followed by its own. */
export function siteMap(pages: readonly SitePage[]): SiteMapRow[] {
  const parents = pageParents(pages);
  const nav = navPlaces(pages);
  const kids = new Map<string | null, SitePage[]>();
  for (const p of pages) {
    const parent = parents.get(p.id) ?? null;
    const list = kids.get(parent) ?? [];
    list.push(p);
    kids.set(parent, list);
  }
  const rows: SiteMapRow[] = [];
  const walk = (parent: string | null, depth: number) => {
    const list = [...(kids.get(parent) ?? [])];
    // Home heads the map whatever its place in the order.
    if (parent === null)
      list.sort((a, b) => Number(b.route === HOME_ROUTE) - Number(a.route === HOME_ROUTE));
    for (const page of list) {
      rows.push({
        page,
        depth,
        parentId: parent,
        children: kids.get(page.id)?.length ?? 0,
        navIndex: nav.get(page.id) ?? null,
      });
      walk(page.id, depth + 1);
    }
  };
  walk(null, 0);
  return rows;
}

/** The page and everything nested under it, by id. */
export function pageAndDescendants(pages: readonly SitePage[], pageId: string): Set<string> {
  const parents = pageParents(pages);
  const out = new Set<string>([pageId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of pages) {
      const parent = parents.get(p.id);
      if (parent && out.has(parent) && !out.has(p.id)) {
        out.add(p.id);
        grew = true;
      }
    }
  }
  return out;
}

export type ReparentRefusal = 'home' | 'into-itself' | 'too-deep' | 'taken' | 'collection';

/** What each refusal says, for the sidebar's toast. */
export const REPARENT_REFUSAL_TEXT: Readonly<Record<ReparentRefusal, string>> = {
  home: 'The home page stays at the top of the site.',
  'into-itself': 'A page cannot go inside itself or a page inside it.',
  'too-deep': 'A route has at most 3 parts, so this would go too deep.',
  taken: 'Another page already has the address this move would give.',
  collection: 'A page cannot go inside a collection page.',
};

/** The routes a move under `parentId` (null: the top level) would give the page and its children, or why not. */
export function planReparent(
  site: Pick<Site, 'pages'>,
  pageId: string,
  parentId: string | null,
): { routes: Map<string, string> } | { refused: ReparentRefusal } {
  const pages = site.pages;
  const page = pages.find((p) => p.id === pageId);
  if (!page || page.route === HOME_ROUTE) return { refused: 'home' };
  const moving = pageAndDescendants(pages, pageId);
  if (parentId && moving.has(parentId)) return { refused: 'into-itself' };
  const parent = parentId ? pages.find((p) => p.id === parentId) : null;
  if (parentId && !parent) return { refused: 'into-itself' };
  if (parent && isCollectionRoute(parent.route)) return { refused: 'collection' };
  const base = parent && parent.route !== HOME_ROUTE ? parent.route : '';
  const last = routeSegments(page.route).pop() ?? slugify(page.title);
  const newRoot = `${base}/${last}`;
  const routes = new Map<string, string>();
  for (const p of pages) {
    if (!moving.has(p.id)) continue;
    const rest = p.route.slice(page.route.length);
    routes.set(p.id, `${newRoot}${rest}`);
  }
  const others = pages.filter((p) => !moving.has(p.id));
  for (const [id, route] of routes) {
    if (routeSegments(route).length > 3) return { refused: 'too-deep' };
    const problem = checkRoute(route, others, id);
    if (problem === 'taken' || problem === 'home-taken') return { refused: 'taken' };
    if (problem === 'too-deep') return { refused: 'too-deep' };
    if (problem) return { refused: 'taken' };
  }
  return { routes };
}

/** The page (with its children) moved under `parentId` (null: out to the top level), its routes rewritten and the page
 *  placed in the order after `afterId` (or after its new parent, or kept where it is). The site unchanged when the
 *  move is refused (planReparent says why). */
export function reparentPage(
  site: Site,
  pageId: string,
  parentId: string | null,
  afterId?: string | null,
): Site {
  const plan = planReparent(site, pageId, parentId);
  if ('refused' in plan) return site;
  let pages = site.pages.map((p) => {
    const route = plan.routes.get(p.id);
    return route && route !== p.route ? { ...p, route } : p;
  });
  // Placed among its new siblings, its children with it: after the one named, else after the new parent's last
  // descendant, else where it was.
  const moving = pageAndDescendants(site.pages, pageId);
  const anchor =
    afterId !== undefined ? afterId : parentId ? lastDescendant(pages, parentId, moving) : null;
  if (anchor && !moving.has(anchor)) {
    const block = pages.filter((p) => moving.has(p.id));
    const rest = pages.filter((p) => !moving.has(p.id));
    const at = rest.findIndex((p) => p.id === anchor);
    pages = [...rest.slice(0, at + 1), ...block, ...rest.slice(at + 1)];
  }
  return { ...site, pages };
}

/** The last page in order that is `parentId` or nested under it, the pages moving aside. */
function lastDescendant(
  pages: readonly SitePage[],
  parentId: string,
  skip: ReadonlySet<string>,
): string {
  const under = pageAndDescendants(pages, parentId);
  let last = parentId;
  for (const p of pages) if (under.has(p.id) && !skip.has(p.id)) last = p.id;
  return last;
}

/** The page just above `pageId` among its siblings in the site map (what Move Into Page Above nests it in), or null. */
export function siblingAbove(pages: readonly SitePage[], pageId: string): SitePage | null {
  const rows = siteMap(pages);
  const row = rows.find((r) => r.page.id === pageId);
  if (!row) return null;
  const siblings = rows.filter((r) => r.parentId === row.parentId);
  const i = siblings.findIndex((r) => r.page.id === pageId);
  const above = i > 0 ? siblings[i - 1]!.page : null;
  return above && above.route !== HOME_ROUTE ? above : null;
}

/** A route for a new page titled `title` inside `parentId`'s page (Add Page Inside). */
export function childRouteBase(pages: readonly SitePage[], parentId: string): string {
  const parent = pages.find((p) => p.id === parentId);
  return parent && parent.route !== HOME_ROUTE ? parent.route : '';
}

/** The page and its children moved together in the site's order, to just before `beforeId` (null: the end). Its
 *  routes are unchanged; the navigation's order follows. */
export function movePageBlock(site: Site, pageId: string, beforeId: string | null): Site {
  const block = pageAndDescendants(site.pages, pageId);
  if (beforeId && block.has(beforeId)) return site;
  const moving = site.pages.filter((p) => block.has(p.id));
  const rest = site.pages.filter((p) => !block.has(p.id));
  const at = beforeId ? rest.findIndex((p) => p.id === beforeId) : rest.length;
  if (at < 0) return site;
  const pages = [...rest.slice(0, at), ...moving, ...rest.slice(at)];
  return pages.every((p, i) => p === site.pages[i]) ? site : { ...site, pages };
}

/** The page after `pageId`'s whole block in the site's order (what "after it" means for a move), or null at the end. */
export function pageAfterBlock(pages: readonly SitePage[], pageId: string): string | null {
  const block = pageAndDescendants(pages, pageId);
  let last = -1;
  pages.forEach((p, i) => {
    if (block.has(p.id)) last = i;
  });
  return pages[last + 1]?.id ?? null;
}

/** Move Up (-1) or Move Down (+1) among the page's siblings in the site map, its children with it. */
export function movePageAmongSiblings(site: Site, pageId: string, delta: -1 | 1): Site {
  const rows = siteMap(site.pages);
  const row = rows.find((r) => r.page.id === pageId);
  if (!row || row.page.route === HOME_ROUTE) return site;
  const siblings = rows.filter((r) => r.parentId === row.parentId && r.page.route !== HOME_ROUTE);
  const i = siblings.findIndex((r) => r.page.id === pageId);
  const other = siblings[i + delta];
  if (!other) return site;
  return delta < 0
    ? movePageBlock(site, pageId, other.page.id)
    : movePageBlock(site, pageId, pageAfterBlock(site.pages, other.page.id));
}

/** Whether Move Up (-1) or Move Down (+1) can move the page among its siblings. */
export function canMoveAmongSiblings(
  pages: readonly SitePage[],
  pageId: string,
  delta: -1 | 1,
): boolean {
  const rows = siteMap(pages);
  const row = rows.find((r) => r.page.id === pageId);
  if (!row || row.page.route === HOME_ROUTE) return false;
  const siblings = rows.filter((r) => r.parentId === row.parentId && r.page.route !== HOME_ROUTE);
  const i = siblings.findIndex((r) => r.page.id === pageId);
  return !!siblings[i + delta];
}
