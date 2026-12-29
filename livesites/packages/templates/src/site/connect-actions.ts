// Connect Content's edits (docs/specs/050-connected-content/connected-content.md "Connect Content"): the link written
// onto a section, with the post page an Articles section's posts fill, and taken off again. Pure, one commit each.
import {
  COLLECTION_SEGMENT,
  HOME_ROUTE,
  SITE_LIMITS,
  checkRoute,
  isConnected,
  isConnectedKind,
  replaceSection,
  siteNodeId,
  tidyRoute,
  type SectionSource,
  type Site,
  type SitePage,
} from '@livesites/design/site';
import type { ConnectedContent } from '@liveworkspace/connected-content';
import { disconnectedSection, type DisconnectLinks } from './disconnect';
import { swapLayout } from './section-library';
import { connectedVariantOf } from './variants/connected';

/** The route an Articles section's posts go under by default: its own page's, or `/journal` on the home page. */
export function defaultPostsRoute(site: Pick<Site, 'pages'>, pageId: string): string {
  const page = site.pages.find((p) => p.id === pageId);
  return !page || page.route === HOME_ROUTE ? '/journal' : page.route;
}

/** Why `base` can't hold posts (a sentence), or null when it can. */
export function postsRouteProblem(site: Pick<Site, 'pages'>, base: string): string | null {
  const route = `${tidyRoute(base)}/${COLLECTION_SEGMENT}`;
  if (tidyRoute(base) === HOME_ROUTE) return 'Posts need a route of their own, like /journal.';
  const taken = site.pages.find((p) => p.route === route);
  if (taken) return null;
  return checkRoute(route, site.pages) ? 'Use letters, numbers and hyphens, like /journal.' : null;
}

/** The title a new post page takes: "Journal Post" for `/journal`. */
export function postPageTitle(base: string): string {
  const last = tidyRoute(base).split('/').filter(Boolean).pop() ?? 'journal';
  const words = last.replace(/-/g, ' ');
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} Post`;
}

/** The link on a section, as one edit. An Articles link with `postsUnder` also gets its post page: the one already at
 *  `<postsUnder>/[slug]`, else a new one left out of the navigation. Unchanged when the section can't take it. */
export function connectSection(
  site: Site,
  sectionId: string,
  source: SectionSource,
  options: { postsUnder?: string | null; postPageId?: string } = {},
): Site {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section || section.kind !== source.kind || !isConnectedKind(section.kind)) return site;
  let next = site;
  let link: SectionSource = source;
  if (source.kind === 'articles') {
    const { postPageId: _old, ...rest } = source;
    link = rest;
    const base = options.postsUnder ? tidyRoute(options.postsUnder) : null;
    if (base && !postsRouteProblem(site, base)) {
      const route = `${base}/${COLLECTION_SEGMENT}`;
      let page: SitePage | undefined = site.pages.find((p) => p.route === route);
      if (!page && site.pages.length < SITE_LIMITS.pages) {
        page = {
          id: options.postPageId ?? siteNodeId('p'),
          route,
          title: postPageTitle(base),
          nav: false,
        };
        next = { ...next, pages: [...next.pages, page] };
      }
      if (page) link = { ...rest, postPageId: page.id };
    }
  }
  // The section's Look follows the link's Show (connected-content.md "Layouts"); Grid has no card, so keeps its own.
  const linked = { ...section, source: link };
  const variant = connectedVariantOf(
    section.kind,
    link.show ?? (link.kind === 'docs' ? 'sidebar' : link.kind === 'form' ? 'stacked' : undefined),
  );
  const moved = variant && variant !== section.variant ? swapLayout(linked, variant) : null;
  return replaceSection(next, sectionId, moved ?? linked);
}

/** The link taken off: the section becomes an ordinary one holding `content`, what it last showed
 *  (disconnect.ts), and the post page stays until removed. */
export function disconnectSection(
  site: Site,
  sectionId: string,
  content: ConnectedContent | null,
  links: DisconnectLinks,
): Site {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section || !isConnected(section)) return site;
  return replaceSection(site, sectionId, disconnectedSection(section, content, links));
}

/** The posts route a section's link names now, or null. */
export function postsUnderOf(
  site: Pick<Site, 'pages'>,
  source: SectionSource | undefined,
): string | null {
  if (source?.kind !== 'articles' || !source.postPageId) return null;
  const page = site.pages.find((p) => p.id === source.postPageId);
  return page ? page.route.slice(0, -COLLECTION_SEGMENT.length - 1) || null : null;
}
