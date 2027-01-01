// Each page as an agent's answer lists it (docs/specs/024-agents/site-for-agents.md "change_site").
import { HOME_ROUTE, sectionsOf, type Site } from '@livesites/design/site';

/** Each page as an answer lists it. */
export function sitePageLines(site: Site) {
  return site.pages.map((p, i) => ({
    place: i + 1,
    id: p.id,
    route: p.route,
    title: p.title,
    sections: sectionsOf(site, p.id).length,
    ...(p.route === HOME_ROUTE ? { home: true as const } : {}),
  }));
}
