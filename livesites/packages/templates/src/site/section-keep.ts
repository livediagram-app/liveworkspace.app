// What Swap Layout keeps when the layout it moves to has no place for some of a section's content
// (docs/specs/030-site/section-library.md "Swap Layout keeps everything"): a Big Quote shows one quote, a Pull Quote no
// picture. Nothing is dropped. What the new layout does not show rides along in the section's tree as hidden nodes,
// named by their slots, so the page never draws them (a node hidden at every breakpoint is left out of the page,
// render-css.ts `hiddenEverywhere`) yet extractContent reads them back, and the next swap to a layout with room shows
// them again. The section-level leftovers sit in one hidden group at the section's end; an item's own leftovers (a
// portrait the layout leaves out) sit hidden inside that item.
import type { SectionKind, SiteNode } from '@livesites/design/site';
import {
  SLOTS,
  frameOf,
  mediaOf,
  node,
  type ButtonContent,
  type ImageContent,
} from './section-kit';
import type { ItemContent, SectionContent } from './section-content';

/** The hidden group a section keeps the rest of its content in. */
export const KEPT_GROUP = 'Kept From Another Layout';

const hide = { hidden: true } as const;

const textNode = (slot: string, value: string | undefined): SiteNode | null =>
  value ? node('text', slot, { text: value, textStyle: 'body', ...hide }) : null;
const imageNode = (slot: string, img: ImageContent | undefined): SiteNode | null =>
  img
    ? node('image', slot, {
        ...(img.src ? { src: img.src } : {}),
        ...(img.alt ? { alt: img.alt } : {}),
        ...(img.art ? { art: img.art } : {}),
        ...(img.mark ? { mark: img.mark } : {}),
        ...mediaOf(img),
        ...frameOf(img),
        ...hide,
      })
    : null;
const buttonNode = (slot: string, b: ButtonContent | undefined): SiteNode | null =>
  b?.text
    ? node('button', slot, { text: b.text, ...(b.link ? { link: b.link } : {}), ...hide })
    : null;

/** An item's fields as hidden slot nodes. */
function itemFieldNodes(item: ItemContent): SiteNode[] {
  return [
    textNode(SLOTS.itemTitle, item.title),
    textNode(SLOTS.itemSubtitle, item.subtitle),
    textNode(SLOTS.itemText, item.text),
    textNode(SLOTS.itemMeta, item.meta),
    imageNode(SLOTS.itemImage, item.image),
    item.icon ? node('icon', SLOTS.itemIcon, { icon: item.icon, ...hide }) : null,
    ...(item.points ?? []).map((p) => textNode(SLOTS.itemPoint, p)),
    buttonNode(SLOTS.itemButton, item.button),
  ].filter((n): n is SiteNode => !!n);
}

const sameImage = (a: ImageContent | undefined, b: ImageContent | undefined) =>
  !a ||
  (!!b &&
    (a.src ?? '') === (b.src ?? '') &&
    (a.alt ?? '') === (b.alt ?? '') &&
    JSON.stringify(mediaOf(a)) === JSON.stringify(mediaOf(b)) &&
    JSON.stringify(frameOf(a)) === JSON.stringify(frameOf(b)) &&
    (!a.art || a.src || a.art === b.art) &&
    (!a.mark || a.src || a.mark === b.mark));

/** What of `item` the shown item lacks: the fields to keep hidden inside it. */
function itemLeftover(item: ItemContent, shown: ItemContent | undefined): ItemContent {
  const out: ItemContent = {};
  if (item.title && item.title !== shown?.title) out.title = item.title;
  if (item.subtitle && item.subtitle !== shown?.subtitle) out.subtitle = item.subtitle;
  if (item.text && item.text !== shown?.text) out.text = item.text;
  if (item.meta && item.meta !== shown?.meta) out.meta = item.meta;
  if (item.image && !sameImage(item.image, shown?.image)) out.image = item.image;
  if (item.icon && item.icon !== shown?.icon) out.icon = item.icon;
  const points = item.points ?? [];
  const shownPoints = shown?.points?.length ?? 0;
  if (points.length > shownPoints) out.points = points.slice(shownPoints);
  if (item.button?.text && item.button.text !== shown?.button?.text) out.button = item.button;
  if (item.link && !shown?.link) out.link = item.link;
  return out;
}

/** What `content` has that `shown` (the content a freshly built layout reads back) does not show. */
export function leftoverContent(content: SectionContent, shown: SectionContent): SectionContent {
  const out: SectionContent = {};
  for (const k of ['eyebrow', 'heading', 'body', 'note', 'brand'] as const) {
    const v = content[k];
    if (v && v !== shown[k]) out[k] = v;
  }
  if (content.image && !sameImage(content.image, shown.image)) out.image = content.image;
  const rest = <T>(list: T[] | undefined, count: number) =>
    list && list.length > count ? list.slice(count) : undefined;
  // The other paragraphs: all of them when the layout shows no Body, else those past the ones it laid out.
  const moreBody =
    shown.body === undefined
      ? content.moreBody
      : rest(content.moreBody, shown.moreBody?.length ?? 0);
  if (moreBody?.length) out.moreBody = moreBody;
  const buttons = rest(content.buttons, shown.buttons?.length ?? 0);
  if (buttons) out.buttons = buttons;
  const items = rest(content.items, shown.items?.length ?? 0);
  if (items) out.items = items;
  const fields = rest(content.fields, shown.fields?.length ?? 0);
  if (fields) out.fields = fields;
  return out;
}

const ITEM_NOUNS: Partial<Record<SectionKind, [string, string]>> = {
  testimonials: ['quote', 'quotes'],
  team: ['person', 'people'],
  pricing: ['plan', 'plans'],
  faq: ['question', 'questions'],
  features: ['feature', 'features'],
  work: ['project', 'projects'],
  gallery: ['picture', 'pictures'],
  stats: ['figure', 'figures'],
  logos: ['logo', 'logos'],
  video: ['video', 'videos'],
  embed: ['embed', 'embeds'],
  footer: ['column', 'columns'],
  header: ['link', 'links'],
};

/** The kept content in words ("2 quotes and a picture"), or null when nothing is kept. */
export function keptWords(kind: SectionKind, root: SiteNode): string | null {
  const group = root.children?.find((c) => c.name === KEPT_GROUP);
  const words: string[] = [];
  const items = group?.children?.filter((c) => c.name === SLOTS.item).length ?? 0;
  if (items) {
    const [one, many] = ITEM_NOUNS[kind] ?? ['item', 'items'];
    words.push(items === 1 ? `1 ${one}` : `${items} ${many}`);
  }
  // The rest of the group, and an item's own hidden leftovers, are details.
  let pieces = group?.children?.filter((c) => c.name !== SLOTS.item).length ?? 0;
  const walk = (n: SiteNode) => {
    for (const c of n.children ?? []) {
      if (c === group) continue;
      if (n.name === SLOTS.item && c.props.hidden === true) pieces++;
      walk(c);
    }
  };
  walk(root);
  if (pieces) words.push(pieces === 1 ? '1 detail' : `${pieces} details`);
  return words.length ? words.join(' and ') : null;
}

/** `root` with `leftover` kept in it, hidden: section-level content in KEPT_GROUP, each item's own inside it. */
export function keepLeftovers(
  root: SiteNode,
  content: SectionContent,
  shown: SectionContent,
): SiteNode {
  const leftover = leftoverContent(content, shown);
  // Item i of the content is the i-th item the layout shows: what it leaves out of each goes inside it.
  let index = 0;
  const shownItems = content.items ?? [];
  const withItems = (n: SiteNode): SiteNode => {
    if (n.name === SLOTS.item) {
      const i = index++;
      const item = shownItems[i];
      if (!item || n.type !== 'stack') return n;
      const { link, ...left } = itemLeftover(item, shown.items?.[i]);
      const extra = itemFieldNodes(left);
      // An item's link is a prop of the item itself, drawn only where the layout draws one (item-link.ts).
      const own = link ? { ...n, props: { ...n.props, link } } : n;
      return extra.length ? { ...own, children: [...(own.children ?? []), ...extra] } : own;
    }
    if (!n.children?.length) return n;
    const children = n.children.map(withItems);
    return children.some((c, i) => c !== n.children![i]) ? { ...n, children } : n;
  };
  const out = withItems(root);
  const kept = [
    textNode(SLOTS.eyebrow, leftover.eyebrow),
    textNode(SLOTS.heading, leftover.heading),
    textNode(SLOTS.body, leftover.body),
    ...(leftover.moreBody ?? []).map((t) => textNode(SLOTS.body, t)),
    textNode(SLOTS.note, leftover.note),
    textNode(SLOTS.brand, leftover.brand),
    imageNode(SLOTS.image, leftover.image),
    ...(leftover.buttons ?? []).map((b) => buttonNode(SLOTS.button, b)),
    ...(leftover.items ?? []).map((item) =>
      node(
        'stack',
        SLOTS.item,
        { direction: 'column', ...hide, ...(item.link ? { link: item.link } : {}) },
        { children: itemFieldNodes(item) },
      ),
    ),
    ...(leftover.fields ?? []).map((f) =>
      node('field', SLOTS.field, {
        text: f.title ?? 'Field',
        fieldKind:
          (['text', 'email', 'textarea', 'select'] as const).find((k) => k === f.meta) ?? 'text',
        ...(f.text ? { placeholder: f.text } : {}),
        ...hide,
      }),
    ),
  ].filter((n): n is SiteNode => !!n);
  if (!kept.length) return out;
  return {
    ...out,
    children: [
      ...(out.children ?? []),
      node('stack', KEPT_GROUP, { direction: 'column', ...hide }, { children: kept }),
    ],
  };
}
