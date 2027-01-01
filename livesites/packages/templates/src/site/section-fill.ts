// A section's words and pictures changed by an agent (docs/specs/024-agents/site-for-agents.md "fill_section"). Where
// every part given has a place in the section already, those nodes alone change, so everything else about the section
// is untouched. Otherwise the layout is built again from the merged content and matched to the section it was
// (section-reconcile.ts), so a part that is still there keeps its id and a person's settings either way. Nothing is
// ever filled from the sample. Pure.
import { walkNodes, type SiteNode } from '@livesites/design/site';
import { SLOTS } from './section-kit';
import { extractContent, type ItemContent, type SectionContent } from './section-content';
import { KEPT_GROUP, keepLeftovers } from './section-keep';
import { contentWithBackdrop, shownWithBackdrop } from './section-backdrop';
import { fillItem, hasSlot, withPicture } from './section-item-fill';
import { groupItems } from './section-items';
import { ownSlotNodes } from './section-more';
import { pointRows } from './section-points';
import { mergeContent, type GivenContent, type GivenItem } from './section-merge';
import { afterFill, reconcile } from './section-reconcile';
import type { SectionVariant } from './section-variant';

const WORDS = {
  eyebrow: SLOTS.eyebrow,
  heading: SLOTS.heading,
  body: SLOTS.body,
  note: SLOTS.note,
  brand: SLOTS.brand,
} as const;

/** The section's items as its content reads them: the shown ones, then those Swap Layout keeps hidden. */
export function contentItems(root: SiteNode): SiteNode[] {
  const out: SiteNode[] = [];
  const walk = (n: SiteNode) => {
    for (const c of n.children ?? []) {
      if (c.name === SLOTS.item) out.push(c);
      else walk(c);
    }
  };
  walk(root);
  return out;
}

const ITEM_SLOT = {
  title: SLOTS.itemTitle,
  subtitle: SLOTS.itemSubtitle,
  text: SLOTS.itemText,
  meta: SLOTS.itemMeta,
  image: SLOTS.itemImage,
  icon: SLOTS.itemIcon,
  button: SLOTS.itemButton,
} as const;

/** The item with what it was given written into its own nodes, or null when one has no node to go in. */
function itemInPlace(
  item: SiteNode,
  given: GivenItem,
  own: ItemContent | undefined,
  merged: ItemContent,
): SiteNode | null {
  if (given.without.length || item.type !== 'stack') return null;
  // Words for a meta kept hidden are drawn, so the item is laid out again with it.
  if (given.content.meta !== undefined && own?.metaHidden) return null;
  const words: ItemContent = {};
  for (const k of Object.keys(given.content) as (keyof ItemContent)[]) {
    if (k === 'pointLinks' || k === 'metaHidden') continue;
    if (k === 'points') {
      if (!given.content.points!.length || !pointRows(item)) return null;
      words.points = merged.points!;
      words.pointLinks = merged.pointLinks ?? merged.points!.map(() => null);
      continue;
    }
    // A footer column's text is its lines, which fillItem writes as its points.
    const lines = k === 'text' && !merged.points && !!pointRows(item);
    if (k !== 'link' && !lines && !hasSlot(item, ITEM_SLOT[k])) return null;
    Object.assign(words, { [k]: merged[k] });
  }
  return fillItem(item, words, false);
}

/** The section with every part given written into the nodes that hold it, or null when the shape has to change. */
function inPlace(
  root: SiteNode,
  variant: SectionVariant,
  given: GivenContent,
  own: SectionContent,
  merged: SectionContent,
  from: readonly (number | null)[],
): SiteNode | null {
  // A look of the section's own may lay its items out again (section-look.ts).
  if (given.without.length || given.content.look) return null;
  const g = given.content;
  const kept = root.children?.find((c) => c.name === KEPT_GROUP);
  const keeps = (slot: string) => !!kept?.children?.some((c) => c.name === slot);
  const edits = new Map<string, SiteNode>();
  const set = (n: SiteNode, props: SiteNode['props']) => edits.set(n.id, { ...n, props });
  for (const k of Object.keys(WORDS) as (keyof typeof WORDS)[]) {
    if (g[k] === undefined) continue;
    const n = ownSlotNodes(root, WORDS[k])[0];
    if (!n) return null;
    set(n, { ...n.props, text: g[k] });
  }
  if (g.image) {
    const n = variant.backdrop ? undefined : ownSlotNodes(root, SLOTS.image)[0];
    if (!n) return null;
    set(n, withPicture(n.props, merged.image!));
  }
  if (g.buttons) {
    const nodes = ownSlotNodes(root, SLOTS.button);
    if (nodes.length !== g.buttons.length || keeps(SLOTS.button)) return null;
    for (const [i, n] of nodes.entries()) {
      const { text, link } = merged.buttons![i]!;
      if (!text) return null;
      set(n, { ...n.props, text, ...(link ? { link } : {}) });
    }
  }
  if (g.fields) {
    const nodes = groupItems(root, 'fields');
    if (nodes.length !== g.fields.length || keeps(SLOTS.field)) return null;
    for (const [i, n] of nodes.entries()) {
      const { title, meta, text } = merged.fields![i]!;
      const { placeholder: _, ...rest } = n.props;
      set(n, {
        ...rest,
        ...(title ? { text: title } : {}),
        fieldKind:
          (['text', 'email', 'textarea', 'select'] as const).find((k) => k === meta) ?? 'text',
        ...(text ? { placeholder: text } : {}),
      });
    }
  }
  if (g.items) {
    const nodes = groupItems(root);
    if (nodes.length !== g.items.length || keeps(SLOTS.item)) return null;
    for (const [i, n] of nodes.entries()) {
      if (from[i] !== i) return null;
      const next = itemInPlace(n, given.items[i]!, own.items?.[i], merged.items![i]!);
      if (!next) return null;
      edits.set(n.id, next);
    }
  }
  const was = new Map([...walkNodes(root)].map((n) => [n.id, n]));
  const settle = (n: SiteNode): SiteNode => {
    const old = was.get(n.id);
    const children = n.children?.map(settle);
    const next = children ? { ...n, children } : n;
    return old ? afterFill(old, next) : next;
  };
  const write = (n: SiteNode): SiteNode => {
    const edited = edits.get(n.id);
    if (edited) return settle(edited);
    return n.children ? { ...n, children: n.children.map(write) } : n;
  };
  return write(root);
}

/** The section's tree with what an agent gives laid over what it holds. */
export function fillSection(
  root: SiteNode,
  variant: SectionVariant,
  given: GivenContent,
): SiteNode {
  const own = contentWithBackdrop(root, variant, extractContent(root));
  const ids = contentItems(root).map((n) => n.id);
  const { content, from } = mergeContent(variant.kind, own, given, ids);
  const placed = inPlace(root, variant, given, own, content, from);
  if (placed) return placed;
  const build = (c: SectionContent) => {
    const built = variant.build(c);
    return keepLeftovers(built, c, shownWithBackdrop(built, variant, c, extractContent(built)));
  };
  return reconcile(root, build(own), build(content), from);
}
