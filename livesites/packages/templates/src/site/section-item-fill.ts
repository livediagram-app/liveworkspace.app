// A section's items made new (docs/specs/030-site/section-library.md "Items"): the words a new item, paragraph or
// button starts with, and an item's slots filled from content. Split from section-items.ts, which re-exports what
// others read.
import { cloneTree, type SectionKind, type SiteNode } from '@livesites/design/site';
import { SLOTS } from './section-kit';
import type { ItemContent } from './section-content';
import { pointRows, setPointWords } from './section-points';
import type { ItemGroup } from './section-items';

// --- Placeholders --------------------------------------------------------------------------------------------------

const PLACEHOLDER: Partial<Record<SectionKind, ItemContent>> = {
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
  stats: { title: '00', text: 'What the figure counts' },
  footer: { title: 'New Column', text: 'A link\nAnother link' },
};

/** The words a new item of a kind starts with. */
export function placeholderItem(kind: SectionKind): ItemContent {
  return PLACEHOLDER[kind] ?? { title: 'New Item', text: 'A line about it.' };
}

/** An item's slot nodes set to `content`: words, picture, icon, points and button. A picture or button the content
 *  does not name keeps its sibling's art and loses its address and link when `fresh` (a new item). */
export function fillItem(item: SiteNode, content: ItemContent, fresh: boolean): SiteNode {
  const points = content.points;
  const set = (n: SiteNode): SiteNode => {
    const props = { ...n.props };
    switch (n.name) {
      case SLOTS.itemTitle:
        if (content.title !== undefined) props.text = content.title;
        break;
      case SLOTS.itemText:
        if (content.text !== undefined) props.text = content.text;
        break;
      case SLOTS.itemMeta:
        if (content.meta !== undefined) props.text = content.meta;
        break;
      case SLOTS.itemImage:
        if (content.image) {
          delete props.src;
          delete props.alt;
          if (content.image.src) props.src = content.image.src;
          if (content.image.alt) props.alt = content.image.alt;
          if (content.image.art) props.art = content.image.art;
          if (content.image.mark && props.logo) props.mark = content.image.mark;
        } else if (fresh) {
          delete props.src;
          delete props.alt;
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
    }
    if (fresh && n.type === 'link' && n.name === SLOTS.item && !content.link) delete props.link;
    const children = n.children?.map(set);
    return { ...n, props, ...(children ? { children } : {}) };
  };
  let out = set(item);
  if (fresh && item.props.link && !content.link) {
    const { link: _gone, ...rest } = out.props;
    out = { ...out, props: rest };
  }
  if (content.link) out = { ...out, props: { ...out.props, link: content.link } };
  return points ? withPoints(out, points) : out;
}

/** An item's points as `points`: each point's words set, the last point's row copied for more, the last rows taken
 *  off for fewer. */
export function withPoints(item: SiteNode, points: string[]): SiteNode {
  if (!points.length) return item;
  const found = pointRows(item);
  if (!found) return item;
  const { holder, rows } = found;
  const kids = holder.children ?? [];
  const next = points.map((words, i) =>
    setPointWords(i < rows.length ? rows[i]! : cloneTree(rows[rows.length - 1]!), words),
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

/** A field made new: its label, a line of text, no placeholder of its own. */
export function freshField(field: SiteNode, content: ItemContent): SiteNode {
  const kinds = ['text', 'email', 'textarea', 'select'] as const;
  const kind = kinds.find((k) => k === content.meta) ?? 'text';
  const { placeholder: _gone, ...rest } = field.props;
  return {
    ...field,
    props: {
      ...rest,
      text: content.title ?? 'New Field',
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
