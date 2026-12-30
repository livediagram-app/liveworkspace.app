// The item a selection is, or is inside (docs/specs/004-interface-design/site-editor.md "Items in a section"): its
// section, group, place and its layout's room. Pure, so the canvas, the panel and the keys read it alike.
import { isConnectedKind, sectionRoot, type Site, type SiteSection } from '@livesites/design/site';
import {
  groupItems,
  itemLimits,
  itemNoun,
  itemOfNode,
  type ItemGroup,
  type ItemLimits,
} from '@livesites/templates/site';

export type SelectedItem = {
  section: SiteSection;
  group: ItemGroup;
  id: string;
  index: number;
  /** The group's item ids, in order. */
  ids: string[];
  limits: ItemLimits;
  noun: [string, string];
  /** The item itself is selected, not a part of it. */
  whole: boolean;
  /** For a point (a plan's feature), the item whose points they are. */
  scope?: string;
};

export function selectedItem(
  site: Site | null,
  selection: { sectionId: string; nodeId?: string } | null,
): SelectedItem | null {
  if (!site || !selection?.nodeId) return null;
  const section = site.sections.find((s) => s.id === selection.sectionId);
  if (!section || isConnectedKind(section.kind)) return null;
  const root = sectionRoot(site, section);
  const hit = itemOfNode(root, selection.nodeId, { nested: true });
  if (!hit) return null;
  const owner = hit.scope ? groupItems(root).find((n) => n.id === hit.scope) : undefined;
  return {
    section,
    group: hit.group,
    id: hit.id,
    index: hit.index,
    ids: groupItems(owner ?? root, hit.group).map((n) => n.id),
    limits: itemLimits(section, hit.group),
    noun: itemNoun(section.kind, hit.group),
    whole: hit.id === selection.nodeId,
    ...(hit.scope ? { scope: hit.scope } : {}),
  };
}

/** A list that holds exactly one (Big Quote's quote, an FAQ's button): nothing to add, move or remove, so it has no
 *  item toolbar, handles or Items group. */
export const onlyOne = (limits: ItemLimits): boolean => limits.max <= 1 && limits.min >= 1;

/** Where Escape steps to from a selection inside an item (site-editor.md "Items in a section"): a part to its item, a
 *  plan's feature to its plan, then (the item itself, answered as its own id) on to the section. */
export function escapeTarget(item: SelectedItem | null): string | null {
  if (!item) return null;
  return item.whole && item.scope ? item.scope : item.id;
}
