// add_item's subtitle and detail (docs/specs/024-agents/site-for-agents.md "add_item"): a new feature is built like its
// neighbour, so a part the neighbour has not is laid out for it here.
import type { Site, SiteSection } from '@livesites/design/site';
import {
  itemParts,
  setItemParts,
  takesItemParts,
  type ItemContent,
} from '@livesites/templates/site';

export function withGivenParts(
  site: Site,
  section: SiteSection,
  id: string,
  { subtitle, meta }: ItemContent,
): Site {
  if (!takesItemParts(section)) return site;
  const now = site.sections.find((s) => s.id === section.id)!;
  const has = itemParts(site, now).find((i) => i.id === id)!;
  const missing = {
    ...(subtitle && has.subtitle === undefined ? { subtitle } : {}),
    ...(meta && has.meta === undefined ? { meta } : {}),
  };
  return Object.keys(missing).length
    ? setItemParts(site, section.id, new Map([[id, missing]]))
    : site;
}
