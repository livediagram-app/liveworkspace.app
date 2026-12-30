// Which site an item publishes, and which of its pages (docs/specs/040-publishing/publishing.md "What a publish is",
// docs/specs/030-site/site-model.md "Where it lives"): the first tab that carries a site is the item's site tab.

import { isRouteShape, trimEdges, type Site, type SitePage } from '@livesites/design/site';

const COLLECTION_SEGMENT = '[slug]';

/** The item's site: the `site` of its first tab that has one, or null when none does. */
export function siteOfTabs(tabs: readonly { site?: Site | null }[]): Site | null {
  for (const tab of tabs) if (tab.site && typeof tab.site === 'object') return tab.site;
  return null;
}

/** The site's name as visitors read it. */
export const siteNameOf = (site: Site): string => site.settings.name || 'Untitled Site';

/** Whether a route is a collection route (`/journal/[slug]`), one page per connected item. */
export function isCollectionRoute(route: string): boolean {
  return route.split('/').includes(COLLECTION_SEGMENT);
}

/** The pages a build writes, in the site's order, and the routes it leaves out until connected content fills them. */
export function publishablePages(site: Site): { pages: SitePage[]; skipped: string[] } {
  const pages: SitePage[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();
  for (const page of site.pages) {
    if (isCollectionRoute(page.route)) {
      skipped.push(page.route);
      continue;
    }
    // Two pages on one route are the model's to prevent; the build keeps the first. A route without a route's shape
    // (one no editor makes: `javascript:x`, `//host`, `/../x`) is never written (routes.ts isRouteShape).
    if (seen.has(page.route) || !isRouteShape(page.route)) continue;
    seen.add(page.route);
    pages.push(page);
  }
  return { pages, skipped };
}

/** The file a route is written to: `/` is `index.html`, `/menu` is `menu/index.html`. */
export function filePathOf(route: string): string {
  const trimmed = trimEdges(route, '/');
  return trimmed ? `${trimmed}/index.html` : 'index.html';
}
