// A Features item's optional parts (docs/specs/030-site/section-library.md "A feature's subtitle and detail"): a
// Subtitle and a Detail, each added to one item or to every item, and where the section's details sit. Each lays the
// section out again from its own words and matches it to what it was (section-fill.ts), so its ids and a person's
// settings stay. Pure; the Design panel and agents' add_item share them.
import {
  sectionRoot,
  updateSectionTree,
  type FeatureDetails,
  type Site,
  type SiteSection,
} from '@livesites/design/site';
import type { ItemContent } from './section-content';
import { extractContent } from './section-content';
import { contentItems, fillSection } from './section-fill';
import { NEW_PART, type ItemPart } from './new-parts';
import { groupItems } from './section-items';
import { sectionVariant } from './section-library';
import type { GivenContent } from './section-merge';

export { NEW_PART, type ItemPart } from './new-parts';

/** Whether a section's items take the parts: a Features section's. */
export const takesItemParts = (section: Pick<SiteSection, 'kind'>) => section.kind === 'features';

export type ItemParts = {
  id: string;
  subtitle?: string;
  meta?: string;
  /** A detail kept hidden in the item, which nothing shows by itself. */
  hiddenMeta?: string;
};

/** Each shown item's parts, in order. */
export function itemParts(site: Site, section: SiteSection): ItemParts[] {
  const root = sectionRoot(site, section);
  const items = extractContent(root).items ?? [];
  return groupItems(root).map((n, i): ItemParts => {
    const { subtitle, meta, metaHidden } = items[i]!;
    return {
      id: n.id,
      ...(subtitle !== undefined ? { subtitle } : {}),
      ...(meta !== undefined ? (metaHidden ? { hiddenMeta: meta } : { meta }) : {}),
    };
  });
}

function filled(site: Site, sectionId: string, given: GivenContent): Site {
  const section = site.sections.find((s) => s.id === sectionId);
  const variant = section && sectionVariant(section.variant);
  if (!variant || !takesItemParts(section)) return site;
  return updateSectionTree(site, sectionId, (root) => fillSection(root, variant, given));
}

/** The items `ids` names with `parts` laid over theirs, the others as they are. */
export function setItemParts(
  site: Site,
  sectionId: string,
  parts: ReadonlyMap<string, Pick<ItemContent, ItemPart>>,
): Site {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section) return site;
  // Every item, what Swap Layout keeps hidden included: a list given leaves out what it does not name.
  const items = contentItems(sectionRoot(site, section)).map((n) => ({
    id: n.id,
    content: parts.get(n.id) ?? {},
    without: [],
  }));
  return filled(site, sectionId, {
    content: { items: items.map((i) => i.content) },
    without: [],
    items,
  });
}

/** `part` given to one item, or with no `itemId` to every shown item without one: the words it keeps hidden, else the
 *  part's own to write over. */
export function addItemPart(site: Site, sectionId: string, part: ItemPart, itemId?: string): Site {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section) return site;
  const wanted = itemParts(site, section).filter(
    (i) => i[part] === undefined && (itemId === undefined || i.id === itemId),
  );
  if (!wanted.length) return site;
  const words = (i: ItemParts) => (part === 'meta' && i.hiddenMeta) || NEW_PART[part];
  return setItemParts(site, sectionId, new Map(wanted.map((i) => [i.id, { [part]: words(i) }])));
}

/** Where the section's items show their detail; Above is the start, held as absent. */
export function setDetailsSit(site: Site, sectionId: string, details: FeatureDetails): Site {
  return filled(site, sectionId, { content: { look: { details } }, without: [], items: [] });
}
