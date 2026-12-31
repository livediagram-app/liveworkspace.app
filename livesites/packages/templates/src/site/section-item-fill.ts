// A section's items made new (docs/specs/030-site/section-library.md "Items"): the words a new item, paragraph or
// button starts with, and an item's slots filled from content. Split from section-items.ts, which re-exports what
// others read.
import {
  cloneTree,
  hiddenEverywhere,
  type NodeProps,
  type SectionKind,
  type SiteLink,
  type SiteNode,
} from '@livesites/design/site';
import { columnLines } from './footer-links';
import { SLOTS, frameOf, mediaOf, type ImageContent } from './section-kit';
import type { ItemContent } from './section-content';
import { pointRows, setPointWords } from './section-points';
import type { ItemGroup } from './section-items';

// --- Placeholders --------------------------------------------------------------------------------------------------

const PLACEHOLDER: Partial<Record<SectionKind, ItemContent>> = {
  // Its subtitle and detail only where the item it is built like shows one (fillItem writes into what is there).
  features: { title: 'New Feature', text: 'A line on what it does, and why it matters.' },
  work: { title: 'New Project', meta: 'Year · Kind', text: 'A line on the project.' },
  gallery: { title: 'New Picture', text: 'A line about the picture.' },
  testimonials: {
    text: 'What they said, in their own words.',
    title: 'Their Name',
    meta: 'Their role',
  },
  team: { title: 'New Person', meta: 'Their role', text: 'A line about them.' },
  pricing: {
    title: 'New Plan',
    meta: 'Price',
    text: 'What this plan includes.',
    points: ['One thing it includes', 'Another thing it includes', 'A third thing'],
    button: { text: 'Choose Plan' },
  },
  faq: { title: 'New Question', text: 'The answer, in a sentence or two.' },
  contact: { title: 'New Detail', text: 'How to reach you' },
  logos: { title: 'New Logo' },
  video: {
    title: 'New Video',
    text: 'A line about it.',
    meta: '0:00',
    image: { art: 'stack', media: 'video' },
  },
  embed: { title: 'New Embed', text: 'A line about it.', image: { art: 'grid', media: 'embed' } },
  stats: { title: '00', text: 'What the figure counts' },
  footer: { title: 'New Column', points: ['A link', 'Another link'] },
};

/** The words a new item of a kind starts with. */
export function placeholderItem(kind: SectionKind): ItemContent {
  return PLACEHOLDER[kind] ?? { title: 'New Item', text: 'A line about it.' };
}

/** A picture node's props showing `image`: its address, description, art, mark and film or embed. */
export function withPicture(props: NodeProps, image: ImageContent): NodeProps {
  const {
    src: _src,
    alt: _alt,
    video: _video,
    embed: _embed,
    show: _show,
    shape: _shape,
    focus: _focus,
    ...rest
  } = props;
  return {
    ...rest,
    ...(image.src ? { src: image.src } : {}),
    ...(image.alt ? { alt: image.alt } : {}),
    ...(image.art ? { art: image.art } : {}),
    ...(image.mark && props.logo ? { mark: image.mark } : {}),
    ...mediaOf(image),
    ...frameOf(image),
  };
}

/** An item's slot nodes set to `content`: words, picture, icon, points and button. A picture or button the content
 *  does not name keeps its sibling's art and loses its address and link when `fresh` (a new item). */
export function fillItem(item: SiteNode, content: ItemContent, fresh: boolean): SiteNode {
  // A footer column's lines are its points: words given as its text are its lines (footer-links.ts).
  const lines =
    !content.points &&
    content.text !== undefined &&
    hasLinkPoints(item) &&
    !hasSlot(item, SLOTS.itemText)
      ? columnLines({ text: content.text })
      : null;
  const points = lines?.length ? lines.map((l) => l.text) : content.points;
  const pointLinks = lines?.length ? lines.map((l) => l.link ?? null) : content.pointLinks;
  const set = (n: SiteNode): SiteNode => {
    const props = { ...n.props };
    switch (n.name) {
      case SLOTS.itemTitle:
        if (content.title !== undefined) props.text = content.title;
        break;
      case SLOTS.itemText:
        if (content.text !== undefined) props.text = content.text;
        break;
      case SLOTS.itemSubtitle:
        if (content.subtitle !== undefined) props.text = content.subtitle;
        break;
      case SLOTS.itemMeta:
        if (content.meta !== undefined) props.text = content.meta;
        break;
      case SLOTS.itemImage:
        if (content.image) return { ...n, props: withPicture(props, content.image) };
        if (fresh) {
          delete props.src;
          delete props.alt;
          // Still a film or an embed, with none chosen yet.
          delete props.video;
          delete props.embed;
          // How its sibling's picture sits is that picture's: a new one follows the section.
          delete props.show;
          delete props.shape;
          delete props.focus;
        }
        break;
      case SLOTS.itemIcon:
        if (content.icon) props.icon = content.icon;
        break;
      case SLOTS.itemButton:
        if (content.button?.text) props.text = content.button.text;
        if (content.button?.link) props.link = content.button.link;
        else if (fresh) delete props.link;
        break;
      case SLOTS.itemPoint:
        if (fresh) delete props.link;
        break;
    }
    if (fresh && n.type === 'link' && n.name === SLOTS.item && !content.link) delete props.link;
    // A detail its sibling keeps hidden is the sibling's own: a new item starts without one.
    const kids = fresh ? n.children?.filter((k) => !isHiddenMeta(k)) : n.children;
    const children = kids?.map(set);
    return { ...n, props, ...(children ? { children } : {}) };
  };
  let out = set(item);
  if (fresh && item.props.link && !content.link) {
    const { link: _gone, ...rest } = out.props;
    out = { ...out, props: rest };
  }
  if (content.link) out = { ...out, props: { ...out.props, link: content.link } };
  return points ? withPoints(out, points, pointLinks) : out;
}

const isHiddenMeta = (n: SiteNode) => n.name === SLOTS.itemMeta && hiddenEverywhere(n);

export const hasSlot = (n: SiteNode, slot: string): boolean =>
  n.name === slot || (n.children ?? []).some((c) => hasSlot(c, slot));
const hasLinkPoints = (n: SiteNode): boolean =>
  (n.type === 'link' && n.name === SLOTS.itemPoint) || (n.children ?? []).some(hasLinkPoints);

/** An item's points as `points`: each point's words set, the last point's row copied for more, the last rows taken
 *  off for fewer. With `links`, each point goes where its link says (none: nowhere); a copied row goes nowhere. */
export function withPoints(
  item: SiteNode,
  points: string[],
  links?: readonly (SiteLink | null)[],
): SiteNode {
  if (!points.length) return item;
  const found = pointRows(item);
  if (!found) return item;
  const { holder, rows } = found;
  const kids = holder.children ?? [];
  const next = points.map((words, i) =>
    setPointWords(
      i < rows.length ? rows[i]! : cloneTree(rows[rows.length - 1]!),
      words,
      links ? (links[i] ?? null) : i < rows.length ? undefined : null,
    ),
  );
  const first = kids.indexOf(rows[0]!);
  const others = kids.filter((c) => !rows.includes(c));
  const children = [...others.slice(0, first), ...next, ...others.slice(first)];
  const swap = (n: SiteNode): SiteNode =>
    n.id === holder.id
      ? { ...n, children }
      : n.children
        ? { ...n, children: n.children.map(swap) }
        : n;
  return swap(item);
}

/** What a new field is labelled. */
export const NEW_FIELD = 'New Field';

/** A field made new: its label, a line of text, no placeholder of its own. */
export function freshField(field: SiteNode, content: ItemContent): SiteNode {
  const kinds = ['text', 'email', 'textarea', 'select'] as const;
  const kind = kinds.find((k) => k === content.meta) ?? 'text';
  const { placeholder: _gone, ...rest } = field.props;
  return {
    ...field,
    props: {
      ...rest,
      text: content.title ?? NEW_FIELD,
      fieldKind: kind,
      ...(content.text ? { placeholder: content.text } : {}),
    },
  };
}

/** The words a new paragraph starts with. */
export const NEW_PARAGRAPH = 'Another paragraph, with words to replace.';
/** What a new button reads. */
export const NEW_BUTTON = 'New Button';

/** A paragraph or button made new: its sibling's style, placeholder words (or `content`'s), and no link until set. */
export function freshOwn(n: SiteNode, group: ItemGroup, content: ItemContent): SiteNode {
  const { link: _gone, ...props } = n.props;
  if (group === 'paragraphs')
    return { ...n, props: { ...props, text: content.text ?? content.title ?? NEW_PARAGRAPH } };
  const link = content.button?.link ?? content.link;
  return {
    ...n,
    props: {
      ...props,
      text: content.button?.text || content.title || NEW_BUTTON,
      ...(link ? { link } : {}),
    },
  };
}
