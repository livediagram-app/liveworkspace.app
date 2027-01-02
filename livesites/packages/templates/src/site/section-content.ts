// A section's words and pictures apart from its layout (docs/specs/030-site/section-library.md "Content"): what every
// variant of a kind is built from, and what is read back out of a section by its slots, so Swap Layout and Shuffle keep
// what a person wrote.
import { hiddenEverywhere } from '@livesites/design/site';
import type { NodeProps, SiteConcept, SiteLink, SiteNode } from '@livesites/design/site';
import { lookOf, type SectionLook } from './section-look';
import { SLOTS, frameOf, mediaOf, type ButtonContent, type ImageContent } from './section-kit';

export type ItemContent = {
  title?: string;
  /** A line under the title in full ink: a company, a teacher (a Features item's). */
  subtitle?: string;
  text?: string;
  /** A small line: a role, a date, a price, a label. */
  meta?: string;
  /** The meta is kept hidden in the item. A Features section, which drew none before 2026-12-31, never shows one by
   *  itself (features-words.ts). */
  metaHidden?: true;
  image?: ImageContent;
  icon?: string;
  link?: SiteLink;
  /** A list inside an item (a plan's features, a footer column's lines). */
  points?: string[];
  /** Where each point goes, at the same place as its words (a footer column's lines); none for one that links
   *  nowhere. */
  pointLinks?: (SiteLink | null)[];
  button?: ButtonContent;
};

export type SectionContent = {
  eyebrow?: string;
  heading?: string;
  /** The first paragraph. */
  body?: string;
  /** The paragraphs after the first, in order: each its own Body, laid out after it (section-more.ts). */
  moreBody?: string[];
  /** Small print under the section (a footnote, an address line). */
  note?: string;
  image?: ImageContent;
  buttons?: ButtonContent[];
  items?: ItemContent[];
  /** A header's or footer's wordmark. */
  brand?: string;
  /** The brand's logo, drawn left of the wordmark (its link's `src`: section-library.md "A header's logo sits left
   *  of its name"). */
  logo?: ImageContent;
  /** A form's fields: each item's title is the label, its meta the kind (`email`, `textarea`). */
  fields?: ItemContent[];
  /** A Logos section's Colours and Logo Height (section-library.md "A logo may be a picture"). */
  logoLook?: LogoLook;
  /** The section's own look, whichever layout draws it (section-look.ts). */
  look?: SectionLook;
  /** A Concept Graphic's rows, which a new one is built with (section-library.md "Concept graphics"); not in its tree,
   *  so never read back out of one. */
  concept?: SiteConcept;
};

export type LogoLook = { tone?: NodeProps['logoTone']; height?: number };

const textOf = (n: SiteNode) => n.props.text ?? '';
const imageOf = (n: SiteNode): ImageContent => ({
  ...(n.props.src ? { src: n.props.src } : {}),
  ...(n.props.shareSrc ? { shareSrc: n.props.shareSrc } : {}),
  ...(n.props.alt ? { alt: n.props.alt } : {}),
  ...(n.props.art ? { art: n.props.art } : {}),
  ...(n.props.mark ? { mark: n.props.mark } : {}),
  ...mediaOf(n.props),
  ...frameOf(n.props),
});
const buttonOf = (n: SiteNode): ButtonContent => ({
  text: textOf(n),
  ...(n.props.link ? { link: n.props.link } : {}),
});

function itemOf(item: SiteNode): ItemContent {
  const out: ItemContent = {};
  let links: (SiteLink | null)[] | undefined;
  const walk = (n: SiteNode) => {
    switch (n.name) {
      case SLOTS.itemTitle:
        out.title ??= textOf(n);
        break;
      case SLOTS.itemText:
        out.text ??= textOf(n);
        break;
      case SLOTS.itemMeta:
        if (out.meta === undefined) {
          out.meta = textOf(n);
          if (hiddenEverywhere(n)) out.metaHidden = true;
        }
        break;
      case SLOTS.itemSubtitle:
        out.subtitle ??= textOf(n);
        break;
      case SLOTS.itemImage:
        out.image ??= imageOf(n);
        break;
      case SLOTS.itemIcon:
        out.icon ??= n.props.icon;
        break;
      case SLOTS.itemPoint:
        (out.points ??= []).push(textOf(n));
        if (n.type === 'link') (links ??= []).push(n.props.link ?? null);
        break;
      case SLOTS.itemButton:
        out.button ??= buttonOf(n);
        break;
    }
    if (n.type === 'link' && n.name === SLOTS.item && n.props.link) out.link = n.props.link;
    for (const c of n.children ?? []) walk(c);
  };
  walk(item);
  if (item.props.link) out.link = item.props.link;
  if (links?.some(Boolean) && links.length === out.points?.length) out.pointLinks = links;
  return out;
}

/** The content a section holds, read from its slots. */
export function extractContent(root: SiteNode): SectionContent {
  const out: SectionContent = {};
  const walk = (n: SiteNode) => {
    switch (n.name) {
      case SLOTS.item:
        (out.items ??= []).push(itemOf(n));
        return;
      case SLOTS.field:
        (out.fields ??= []).push({
          title: textOf(n),
          meta: n.props.fieldKind ?? 'text',
          ...(n.props.placeholder ? { text: n.props.placeholder } : {}),
        });
        return;
      case SLOTS.eyebrow:
        out.eyebrow ??= textOf(n);
        break;
      case SLOTS.heading:
        out.heading ??= textOf(n);
        break;
      case SLOTS.body:
        if (out.body === undefined) out.body = textOf(n);
        else (out.moreBody ??= []).push(textOf(n));
        break;
      case SLOTS.note:
        out.note ??= textOf(n);
        break;
      case SLOTS.brand:
        out.brand ??= textOf(n);
        if (n.type === 'link' && n.props.src) out.logo ??= { src: n.props.src };
        break;
      case SLOTS.image:
        out.image ??= imageOf(n);
        break;
      case SLOTS.button:
        (out.buttons ??= []).push(buttonOf(n));
        break;
    }
    for (const c of n.children ?? []) walk(c);
  };
  walk(root);
  const look = {
    ...(root.props.logoTone ? { tone: root.props.logoTone } : {}),
    ...(root.props.logoHeight ? { height: root.props.logoHeight } : {}),
  };
  if (Object.keys(look).length) out.logoLook = look;
  const own = lookOf(root);
  if (own) out.look = own;
  return out;
}

/** Content laid over a kind's sample: what the section has wins, the sample fills what it lacks (a heading-only AI
 *  section still gets pictures). Items are taken whole from whichever has them. */
export function withSample(content: SectionContent, sample: SectionContent): SectionContent {
  return {
    ...sample,
    ...Object.fromEntries(Object.entries(content).filter(([, v]) => v !== undefined && v !== '')),
  };
}
